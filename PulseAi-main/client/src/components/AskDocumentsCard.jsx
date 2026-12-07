import { useRef, useState } from 'react';
import {
  FileText,
  MessageSquareText,
  Send,
  Trash2,
  Upload,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import { taskService } from '../services/taskService';
import { extractErrorMessage } from '../services/api';
import { formatFileSize } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

const ALLOWED_DOC_EXTS = ['.txt', '.md', '.csv', '.json', '.pdf'];
const MAX_DOC_BYTES = 5 * 1024 * 1024;

export default function AskDocumentsCard({ task, onTaskUpdated }) {
  const { addToast } = useToast();
  const docInputRef = useRef(null);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);

  const documents = task.documents || [];

  const handleDocUpload = async (file) => {
    if (!file) return;
    setError('');
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_DOC_EXTS.includes(ext)) {
      setError(`Unsupported document format "${file.name}". Allowed: TXT, MD, CSV, JSON, PDF.`);
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setError(`Document "${file.name}" exceeds the 5 MB limit.`);
      return;
    }

    setUploadingDoc(true);
    try {
      const updatedTask = await taskService.uploadDocument(task._id, file);
      onTaskUpdated(updatedTask);
      addToast(`Indexed "${file.name}" for Q&A`, 'success');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to upload document.'));
    } finally {
      setUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = '';
    }
  };

  const handleDeleteDoc = async (docId, name) => {
    setDeletingDocId(docId);
    setError('');
    try {
      const updatedTask = await taskService.deleteDocument(task._id, docId);
      onTaskUpdated(updatedTask);
      addToast(`Removed "${name}"`, 'info');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete document.'));
    } finally {
      setDeletingDocId(null);
    }
  };

  const handleAsk = async (e) => {
    e.preventDefault();
    setError('');
    const trimmed = question.trim();
    if (trimmed.length < 2) {
      setError('Please enter a question (at least 2 characters).');
      return;
    }

    setAsking(true);
    try {
      const result = await taskService.askDocuments(task._id, trimmed);
      setHistory((prev) => [
        ...prev,
        {
          id: Date.now(),
          question: trimmed,
          answer: result.answer,
          citations: result.citations || [],
          providerLabel: result.providerLabel,
          isFallback: result.isFallback,
        },
      ]);
      setQuestion('');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to query documents.'));
    } finally {
      setAsking(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <MessageSquareText className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Ask Your Documents</h2>
            <p className="text-[11px] text-slate-500">
              Upload TXT, MD, CSV, JSON, or PDF files and ask grounded questions
            </p>
          </div>
        </div>

        <div>
          <input
            ref={docInputRef}
            type="file"
            accept=".txt,.md,.csv,.json,.pdf"
            className="hidden"
            onChange={(e) => handleDocUpload(e.target.files?.[0])}
            disabled={uploadingDoc}
          />
          <button
            type="button"
            onClick={() => docInputRef.current?.click()}
            disabled={uploadingDoc}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{uploadingDoc ? 'Indexing...' : 'Add Document'}</span>
          </button>
        </div>
      </div>

      {/* Indexed Document Chips */}
      {documents.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {documents.map((doc) => (
            <div
              key={doc._id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
            >
              <FileText className="h-3.5 w-3.5 text-indigo-500" />
              <span className="max-w-[160px] truncate font-medium">{doc.originalName}</span>
              <span className="text-[11px] text-slate-400">({formatFileSize(doc.size)})</span>
              <button
                type="button"
                onClick={() => handleDeleteDoc(doc._id, doc.originalName)}
                disabled={deletingDocId === doc._id}
                className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                title="Remove document"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-[11px] text-slate-400">
          No knowledge documents indexed yet. You can add a document above or query the task
          description.
        </p>
      )}

      {error ? (
        <div
          className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Conversation Response Area */}
      <div className="mt-4 max-h-80 space-y-3 overflow-y-auto pr-1">
        {history.length === 0 && !asking ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
            <p className="text-xs text-slate-500">
              Ask a question below to retrieve answers with verified source citations.
            </p>
          </div>
        ) : null}

        {history.map((item) => (
          <div
            key={item.id}
            className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900">Q: {item.question}</p>
              {item.providerLabel ? (
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    item.isFallback
                      ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                      : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  }`}
                >
                  {item.isFallback ? 'Local Retrieval' : item.providerLabel}
                </span>
              ) : null}
            </div>

            <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
              {item.answer}
            </p>

            {/* Source Citation Footer */}
            <div className="border-t border-slate-200/80 pt-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <BookOpen className="h-3 w-3 text-indigo-500" />
                <span>Sources:</span>
              </div>
              {item.citations.length > 0 ? (
                <ul className="mt-1 space-y-1">
                  {item.citations.map((cite, idx) => (
                    <li
                      key={`${cite.sourceName}-${idx}`}
                      className="rounded-md bg-white px-2.5 py-1.5 text-[11px] text-slate-600 ring-1 ring-slate-200/80"
                    >
                      <span className="font-semibold text-slate-800">{cite.sourceName}</span>
                      {cite.excerpt ? (
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                          &ldquo;{cite.excerpt}&rdquo;
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">
                  No matching source documents referenced.
                </p>
              )}
            </div>
          </div>
        ))}

        {asking ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-500">
            Searching uploaded documents and preparing grounded response...
          </div>
        ) : null}
      </div>

      {/* Question Input */}
      <form onSubmit={handleAsk} className="mt-4 flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about your uploaded documents..."
          disabled={asking}
          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
        <button
          type="submit"
          disabled={asking}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{asking ? 'Asking...' : 'Ask'}</span>
        </button>
      </form>
    </section>
  );
}
