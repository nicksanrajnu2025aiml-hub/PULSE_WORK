const path = require('path');
const AppError = require('../utils/AppError');
const { extractTextFromDocument } = require('../utils/documentExtractor');
const { generateTaskSummary, answerDocumentQuestion } = require('../utils/aiService');
const { safeDeleteFile } = require('../utils/fileCleanup');
const { assertValidObjectId } = require('./taskController');

async function summariseTask(req, res, next) {
  try {
    const task = req.task;
    const result = await generateTaskSummary(task);

    task.aiSummary = {
      content: result.summary,
      mode: result.mode,
      generatedAt: new Date(),
    };
    task.activity.push({
      action: 'ai_summary_generated',
      message: `Generated AI summary (${result.mode})`,
      performedBy: req.user._id,
      timestamp: new Date(),
    });

    await task.save();
    await task.populate([
      { path: 'createdBy', select: 'name email role' },
      { path: 'assignedTo', select: 'name email role' },
      { path: 'activity.performedBy', select: 'name email role' },
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...result,
        generatedAt: task.aiSummary.generatedAt,
        task,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function uploadTaskDocument(req, res, next) {
  try {
    if (!req.file) {
      return next(
        new AppError('Please select a supported document (TXT, MD, CSV, JSON, PDF).', 400)
      );
    }

    const storedRelativePath = path.join('documents', req.file.filename);
    const extractedText = await extractTextFromDocument(req.file.path, req.file.originalname);

    if (!extractedText || !extractedText.trim()) {
      await safeDeleteFile(storedRelativePath);
      return next(
        new AppError('Could not extract readable text from the uploaded document.', 400)
      );
    }

    const task = req.task;
    task.documents.push({
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: storedRelativePath,
      extractedText: extractedText.slice(0, 50000),
      uploadedAt: new Date(),
    });

    task.activity.push({
      action: 'document_added',
      message: `Indexed document "${req.file.originalname}" for Q&A`,
      performedBy: req.user._id,
      timestamp: new Date(),
    });

    await task.save();
    await task.populate([
      { path: 'createdBy', select: 'name email role' },
      { path: 'assignedTo', select: 'name email role' },
      { path: 'activity.performedBy', select: 'name email role' },
    ]);

    return res.status(201).json({
      success: true,
      message: 'Document uploaded and indexed for Q&A.',
      data: { task },
    });
  } catch (err) {
    if (req.file) {
      await safeDeleteFile(path.join('documents', req.file.filename)).catch(() => {});
    }
    return next(err);
  }
}

async function deleteTaskDocument(req, res, next) {
  try {
    assertValidObjectId(req.params.documentId, 'document ID');
    const task = req.task;
    const doc = task.documents.id(req.params.documentId);

    if (!doc) {
      return next(new AppError('Document not found.', 404));
    }

    const originalName = doc.originalName;
    const storedPath = doc.path;
    doc.deleteOne();

    task.activity.push({
      action: 'document_removed',
      message: `Removed Q&A document "${originalName}"`,
      performedBy: req.user._id,
      timestamp: new Date(),
    });

    await task.save();
    await safeDeleteFile(storedPath);

    await task.populate([
      { path: 'createdBy', select: 'name email role' },
      { path: 'assignedTo', select: 'name email role' },
      { path: 'activity.performedBy', select: 'name email role' },
    ]);

    return res.status(200).json({
      success: true,
      message: 'Document removed successfully.',
      data: { task },
    });
  } catch (err) {
    return next(err);
  }
}

async function askDocuments(req, res, next) {
  try {
    const { question } = req.body;
    if (!question || typeof question !== 'string' || question.trim().length < 2) {
      return next(new AppError('Please enter a valid question (at least 2 characters).', 400));
    }

    const result = await answerDocumentQuestion(req.task, question.trim());

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  summariseTask,
  uploadTaskDocument,
  deleteTaskDocument,
  askDocuments,
};
