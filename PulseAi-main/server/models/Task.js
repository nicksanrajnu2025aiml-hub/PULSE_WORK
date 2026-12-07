const mongoose = require('mongoose');

const STATUS_VALUES = ['To do', 'Doing', 'Done'];
const PRIORITY_VALUES = ['Low', 'Medium', 'High', 'Urgent'];

const attachmentSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimetype: {
      type: String,
      required: true,
      enum: ['image/png', 'image/jpeg'],
    },
    size: {
      type: Number,
      required: true,
      max: [5 * 1024 * 1024, 'File size cannot exceed 5 MB'],
    },
    path: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const documentSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: {
      type: Number,
      required: true,
      max: [5 * 1024 * 1024, 'Document size cannot exceed 5 MB'],
    },
    path: { type: String, required: true },
    extractedText: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const activitySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        'created',
        'updated',
        'status_changed',
        'priority_changed',
        'attachment_added',
        'attachment_removed',
        'document_added',
        'document_removed',
        'ai_summary_generated',
      ],
    },
    message: { type: String, required: true },
    field: { type: String },
    fromValue: { type: String },
    toValue: { type: String },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title must be 3-120 characters'],
      trim: true,
      minlength: [3, 'Title must be 3-120 characters'],
      maxlength: [120, 'Title must be 3-120 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    status: {
      type: String,
      enum: {
        values: STATUS_VALUES,
        message: 'Status must be To do, Doing, or Done',
      },
      default: 'To do',
    },
    priority: {
      type: String,
      enum: {
        values: PRIORITY_VALUES,
        message: 'Priority must be Low, Medium, High, or Urgent',
      },
      default: 'Medium',
    },
    dueDate: {
      type: Date,
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    documents: {
      type: [documentSchema],
      default: [],
    },
    activity: {
      type: [activitySchema],
      default: [],
    },
    aiSummary: {
      content: { type: String, default: '' },
      mode: {
        type: String,
        enum: ['openai', 'gemini', 'fallback', null],
        default: null,
      },
      generatedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
  }
);

taskSchema.index({ createdBy: 1, status: 1, priority: 1, createdAt: -1 });
taskSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.model('Task', taskSchema);
module.exports.STATUS_VALUES = STATUS_VALUES;
module.exports.PRIORITY_VALUES = PRIORITY_VALUES;
