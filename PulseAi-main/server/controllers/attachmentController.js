const fs = require('fs');
const path = require('path');
const Task = require('../models/Task');
const AppError = require('../utils/AppError');
const { verifyImageSignature } = require('../middleware/upload');
const { safeDeleteFile, resolveSafeUploadPath } = require('../utils/fileCleanup');
const { assertValidObjectId } = require('./taskController');

async function uploadTaskAttachment(req, res, next) {
  try {
    if (!req.file) {
      return next(new AppError('Please select a PNG or JPG image to upload.', 400));
    }

    const storedRelativePath = path.join('attachments', req.file.filename);
    const isValidSig = await verifyImageSignature(req.file.path, req.file.mimetype);
    if (!isValidSig) {
      await safeDeleteFile(storedRelativePath);
      return next(
        new AppError('Invalid image file content. Only genuine PNG and JPG files are accepted.', 400)
      );
    }

    const task = req.task;
    const attachmentData = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: storedRelativePath,
      uploadedAt: new Date(),
    };

    task.attachments.push(attachmentData);
    task.activity.push({
      action: 'attachment_added',
      message: `Uploaded attachment "${req.file.originalname}"`,
      performedBy: req.user._id,
      timestamp: new Date(),
    });

    await task.save();
    await task.populate([
      { path: 'createdBy', select: 'name email role' },
      { path: 'assignedTo', select: 'name email role' },
      { path: 'activity.performedBy', select: 'name email role' },
    ]);

    const addedAttachment = task.attachments[task.attachments.length - 1];

    return res.status(201).json({
      success: true,
      message: 'Attachment uploaded successfully.',
      data: {
        attachment: addedAttachment,
        task,
      },
    });
  } catch (err) {
    if (req.file) {
      await safeDeleteFile(path.join('attachments', req.file.filename)).catch(() => {});
    }
    return next(err);
  }
}

async function getTaskAttachmentFile(req, res, next) {
  try {
    assertValidObjectId(req.params.attachmentId, 'attachment ID');
    const task = req.task;
    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) {
      return next(new AppError('Attachment not found.', 404));
    }

    const fullPath = resolveSafeUploadPath(attachment.path);
    if (!fullPath || !fs.existsSync(fullPath)) {
      return next(new AppError('Attachment file not found on server.', 404));
    }

    res.setHeader('Content-Type', attachment.mimetype);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(attachment.originalName)}"`
    );
    return res.sendFile(fullPath);
  } catch (err) {
    return next(err);
  }
}

async function deleteTaskAttachment(req, res, next) {
  try {
    assertValidObjectId(req.params.attachmentId, 'attachment ID');
    const task = req.task;
    const attachment = task.attachments.id(req.params.attachmentId);

    if (!attachment) {
      return next(new AppError('Attachment not found.', 404));
    }

    const originalName = attachment.originalName;
    const storedPath = attachment.path;

    attachment.deleteOne();
    task.activity.push({
      action: 'attachment_removed',
      message: `Removed attachment "${originalName}"`,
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
      message: 'Attachment removed successfully.',
      data: { task },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  uploadTaskAttachment,
  getTaskAttachmentFile,
  deleteTaskAttachment,
};
