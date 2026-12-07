const config = require('../config/env');

function formatDateDdMmYyyy(dateValue) {
  if (!dateValue) return 'Not set';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return 'Not set';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function buildTaskContextPrompt(task) {
  const attachmentList = (task.attachments || []).map(
    (a) => `- ${a.originalName} (${a.mimetype}, ${(a.size / 1024).toFixed(1)} KB)`
  );
  const documentList = (task.documents || []).map(
    (d) =>
      `- ${d.originalName} (${(d.size / 1024).toFixed(1)} KB): ${(d.extractedText || '').slice(0, 1200)}`
  );

  return [
    `Title: ${task.title}`,
    `Status: ${task.status}`,
    `Priority: ${task.priority}`,
    `Due Date: ${formatDateDdMmYyyy(task.dueDate)}`,
    `Description: ${task.description || 'No description provided.'}`,
    attachmentList.length ? `Image Attachments:\n${attachmentList.join('\n')}` : 'Image Attachments: None',
    documentList.length ? `Uploaded Documents:\n${documentList.join('\n')}` : 'Uploaded Documents: None',
  ].join('\n');
}

function buildFallbackSummary(task) {
  const desc = (task.description || '').trim();
  const sentences = desc
    ? desc
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const keyPoint = sentences.length > 0 ? sentences.slice(0, 2).join(' ') : 'No detailed description has been added yet.';
  const attachmentsCount = (task.attachments || []).length;
  const docsCount = (task.documents || []).length;
  const attachmentNames = (task.attachments || []).map((a) => a.originalName);
  const docNames = (task.documents || []).map((d) => d.originalName);

  const lines = [
    `Task Overview: "${task.title}" is currently in "${task.status}" status with ${task.priority} priority (Due: ${formatDateDdMmYyyy(task.dueDate)}).`,
    `Description Extract: ${keyPoint}`,
  ];

  if (attachmentsCount > 0) {
    lines.push(`Image Attachments (${attachmentsCount}): ${attachmentNames.join(', ')}.`);
  }
  if (docsCount > 0) {
    lines.push(`Knowledge Documents (${docsCount}): ${docNames.join(', ')}.`);
  }
  if (attachmentsCount === 0 && docsCount === 0) {
    lines.push('Context Files: No attachments or documents are linked to this task yet.');
  }

  return {
    summary: lines.join('\n\n'),
    mode: 'fallback',
    providerLabel: 'Extractive Fallback (No AI API key configured)',
    isFallback: true,
  };
}

async function callOpenAiChat(systemPrompt, userPrompt) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.openAiApiKey}`,
    },
    body: JSON.stringify({
      model: config.openAiModel,
      temperature: 0.2,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

async function callGeminiChat(systemPrompt, userPrompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel
  )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return (
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim() || ''
  );
}

async function generateTaskSummary(task) {
  const contextText = buildTaskContextPrompt(task);
  const systemPrompt =
    'You are PulseWorks AI, an enterprise task assistant. Produce a concise, accurate summary strictly grounded in the provided task details, attachments, and documents. Do not invent facts or files.';

  if (config.openAiApiKey) {
    const content = await callOpenAiChat(
      systemPrompt,
      `Summarise this task concisely with key takeaways and next actions:\n\n${contextText}`
    );
    return {
      summary: content,
      mode: 'openai',
      providerLabel: `OpenAI (${config.openAiModel})`,
      isFallback: false,
    };
  }

  if (config.geminiApiKey) {
    const content = await callGeminiChat(
      systemPrompt,
      `Summarise this task concisely with key takeaways and next actions:\n\n${contextText}`
    );
    return {
      summary: content,
      mode: 'gemini',
      providerLabel: `Google Gemini (${config.geminiModel})`,
      isFallback: false,
    };
  }

  return buildFallbackSummary(task);
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'about',
  'what', 'which', 'who', 'whom', 'when', 'where', 'why', 'how',
  'do', 'does', 'did', 'can', 'could', 'would', 'should', 'will',
  'this', 'that', 'these', 'those', 'and', 'or', 'but', 'if', 'it', 'its',
]);

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

function chunkText(text, maxLen = 450) {
  const paragraphs = (text || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks = [];

  for (const para of paragraphs) {
    if (para.length <= maxLen) {
      chunks.push(para);
    } else {
      const sentences = para.split(/(?<=[.!?])\s+/);
      let current = '';
      for (const s of sentences) {
        if ((current + ' ' + s).trim().length > maxLen && current) {
          chunks.push(current.trim());
          current = s;
        } else {
          current = (current + ' ' + s).trim();
        }
      }
      if (current) chunks.push(current.trim());
    }
  }
  return chunks;
}

function retrieveRelevantPassages(task, question) {
  const qTokens = tokenize(question);
  const candidates = [];

  for (const doc of task.documents || []) {
    const chunks = chunkText(doc.extractedText || '');
    chunks.forEach((chunk, index) => {
      const cTokens = tokenize(chunk);
      let score = 0;
      for (const qt of qTokens) {
        if (cTokens.includes(qt)) score += 2;
        else if (chunk.toLowerCase().includes(qt)) score += 1;
      }
      candidates.push({
        sourceName: doc.originalName,
        sourceType: 'document',
        sourceId: doc._id.toString(),
        excerpt: chunk,
        chunkIndex: index,
        score,
      });
    });
  }

  // Also allow querying task description if documents are absent or query matches task description
  if (task.description && task.description.trim()) {
    const descChunks = chunkText(task.description);
    descChunks.forEach((chunk, index) => {
      const cTokens = tokenize(chunk);
      let score = 0;
      for (const qt of qTokens) {
        if (cTokens.includes(qt)) score += 1.5;
      }
      if (score > 0) {
        candidates.push({
          sourceName: `Task Description (${task.title})`,
          sourceType: 'task_description',
          sourceId: task._id.toString(),
          excerpt: chunk,
          chunkIndex: index,
          score,
        });
      }
    });
  }

  const matched = candidates
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  return matched;
}

async function answerDocumentQuestion(task, question) {
  const docs = task.documents || [];
  const attachments = task.attachments || [];

  if (docs.length === 0 && !task.description?.trim()) {
    return {
      answer:
        'No readable documents or task description content are available to answer this question. Upload a supported document (TXT, MD, CSV, JSON, or PDF) in the Ask Your Documents panel first.',
      citations: [],
      mode: 'fallback',
      providerLabel: 'Local Retrieval (No matching documents)',
      isFallback: true,
    };
  }

  let passages = retrieveRelevantPassages(task, question);

  // If user uploaded documents but query terms didn't directly overlap, pass top excerpt from documents for AI or inform honestly
  if (passages.length === 0 && docs.length > 0 && (config.openAiApiKey || config.geminiApiKey)) {
    passages = docs.slice(0, 3).map((doc) => ({
      sourceName: doc.originalName,
      sourceType: 'document',
      sourceId: doc._id.toString(),
      excerpt: (doc.extractedText || '').slice(0, 600),
      chunkIndex: 0,
      score: 0.1,
    }));
  }

  if (passages.length === 0) {
    const imageNote =
      attachments.length > 0 && docs.length === 0
        ? ` Note: This task has ${attachments.length} image attachment(s) (${attachments
            .map((a) => a.originalName)
            .join(', ')}), which are stored as visual attachments; upload a text/PDF document below for full text retrieval.`
        : '';
    return {
      answer: `No passages in the uploaded documents or task description matched your question.${imageNote}`,
      citations: [],
      mode: 'fallback',
      providerLabel: 'Local Keyword Retrieval (No AI API key configured)',
      isFallback: true,
    };
  }

  const uniqueCitationsMap = new Map();
  for (const p of passages) {
    if (!uniqueCitationsMap.has(p.sourceName)) {
      uniqueCitationsMap.set(p.sourceName, {
        sourceName: p.sourceName,
        sourceType: p.sourceType,
        excerpt: p.excerpt.slice(0, 240) + (p.excerpt.length > 240 ? '...' : ''),
      });
    }
  }
  const citations = Array.from(uniqueCitationsMap.values());

  const contextBlock = passages
    .map((p, idx) => `[Source ${idx + 1}: ${p.sourceName}]\n${p.excerpt}`)
    .join('\n\n');

  const systemPrompt =
    'You are PulseWorks AI Document QA. Answer the user question using ONLY the provided source excerpts. If the excerpts do not contain the answer, say so explicitly. Never fabricate facts or citations.';

  if (config.openAiApiKey) {
    const answer = await callOpenAiChat(
      systemPrompt,
      `Question: ${question}\n\nRetrieved Context:\n${contextBlock}`
    );
    return {
      answer,
      citations,
      mode: 'openai',
      providerLabel: `OpenAI (${config.openAiModel})`,
      isFallback: false,
    };
  }

  if (config.geminiApiKey) {
    const answer = await callGeminiChat(
      systemPrompt,
      `Question: ${question}\n\nRetrieved Context:\n${contextBlock}`
    );
    return {
      answer,
      citations,
      mode: 'gemini',
      providerLabel: `Google Gemini (${config.geminiModel})`,
      isFallback: false,
    };
  }

  // Clearly-identified extractive fallback
  const formattedExcerpts = passages
    .slice(0, 3)
    .map((p) => `From ${p.sourceName}:\n"${p.excerpt}"`)
    .join('\n\n');

  return {
    answer: `Based on local document retrieval (no external AI provider key is configured), here are the most relevant excerpts found:\n\n${formattedExcerpts}`,
    citations,
    mode: 'fallback',
    providerLabel: 'Local Extractive Retrieval (No AI API key configured)',
    isFallback: true,
  };
}

module.exports = {
  generateTaskSummary,
  answerDocumentQuestion,
  formatDateDdMmYyyy,
};
