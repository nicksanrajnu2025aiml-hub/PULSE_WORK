const express = require('express');
const {
  getTasks,
  createTask,
  getTaskById,
  updateTask,
  deleteTask,
  getAnalytics,
  verifyTaskOwnershipMiddleware,
} = require('../controllers/taskController');
const {
  uploadTaskAttachment,
  getTaskAttachmentFile,
  deleteTaskAttachment,
} = require('../controllers/attachmentController');
const {
  summariseTask,
  uploadTaskDocument,
  deleteTaskDocument,
  askDocuments,
} = require('../controllers/aiController');
const { authenticate } = require('../middleware/auth');
const { uploadAttachment } = require('../middleware/upload');
const { uploadDocument } = require('../middleware/documentUpload');

const router = express.Router();

router.use(authenticate);

// Analytics route must come before /:id
router.get('/analytics', getAnalytics);

router.route('/').get(getTasks).post(createTask);

router.route('/:id').get(getTaskById).patch(updateTask).delete(deleteTask);

// Attachment routes (PNG/JPG only, max 5 MB)
router.post(
  '/:id/attachments',
  verifyTaskOwnershipMiddleware,
  uploadAttachment.single('file'),
  uploadTaskAttachment
);
router.get(
  '/:id/attachments/:attachmentId',
  verifyTaskOwnershipMiddleware,
  getTaskAttachmentFile
);
router.delete(
  '/:id/attachments/:attachmentId',
  verifyTaskOwnershipMiddleware,
  deleteTaskAttachment
);

// AI Summary & Document Q&A routes
router.post('/:id/ai/summary', verifyTaskOwnershipMiddleware, summariseTask);
router.post(
  '/:id/documents',
  verifyTaskOwnershipMiddleware,
  uploadDocument.single('file'),
  uploadTaskDocument
);
router.delete(
  '/:id/documents/:documentId',
  verifyTaskOwnershipMiddleware,
  deleteTaskDocument
);
router.post('/:id/ai/ask', verifyTaskOwnershipMiddleware, askDocuments);

module.exports = router;
