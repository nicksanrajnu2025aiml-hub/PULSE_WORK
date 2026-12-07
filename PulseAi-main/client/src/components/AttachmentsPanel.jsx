import { useRef, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, Paperclip, Trash2, UploadCloud } from 'lucide-react';
import { taskService } from '../services/taskService';
import { extractErrorMessage } from '../services/api';
import { formatFileSize } from '../utils/formatters';
import { formatDateTimeDdMmYyyy } from '../utils/date';
import { useToast } from '../context/ToastContext';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ['image/png', 'image/jpeg'];
const ALLOWED_EXTS = ['.png', '.jpg', '.jpeg'];

export default function AttachmentsPanel({ task, onTaskUpdated }) {
  const { addToast } = useToast();
  const fileInputRef = useRef(null);

  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const validateFile = (file) => {
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_TYPES.includes(file.type) || !ALLOWED_EXTS.includes(ext)) {
      return `Unsupported file format "${file.name}". Only PNG and JPG images are accepted.`;
    }
    if (file.size > MAX_BYTES) {
      return `File "${file.name}" (${formatFileSize(file.size)}) exceeds the 5 MB maximum limit.`;
    }
    return null;
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploadError('');

    const validationError = validateFile(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      const result = await taskService.uploadAttachment(task._id, file, (evt) => {
        if (evt.total) {
          setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      });
      onTaskUpdated(result.task);
      addToast(`Uploaded "${file.name}"`, 'success');
    } catch (err) {
      setUploadError(extractErrorMessage(err, 'Failed to upload attachment.'));
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleDelete = async (attachmentId, filename) => {
    setDeletingId(attachmentId);
    setUploadError('');
    try {
      const updatedTask = await taskService.deleteAttachment(task._id, attachmentId);
      onTaskUpdated(updatedTask);
      addToast(`Removed "${filename}"`, 'info');
    } catch (err) {
      setUploadError(extractErrorMessage(err, 'Failed to remove attachment.'));
    } finally {
      setDeletingId(null);
    }
  };

  const attachments = task.attachments || [];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Paperclip className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-semibold text-slate-900">Attachments</h2>
        </div>
        <span className="text-xs text-slate-400">PNG / JPG · Max 5 MB</span>
      </div>

      {/* Drag & Drop + File Picker */}
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragActive(false);
        }}
        onDrop={handleDrop}
        className={`mt-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
          dragActive
            ? 'border-indigo-500 bg-indigo-50/70'
            : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
        }`}
      >
        <UploadCloud
          className={`h-7 w-7 ${dragActive ? 'text-indigo-600' : 'text-slate-400'}`}
        />
        <p className="mt-2 text-xs font-medium text-slate-700">
          Drag and drop a PNG or JPG image here
        </p>
        <p className="mt-0.5 text-[11px] text-slate-400">Maximum file size: 5 MB</p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,image/png,image/jpeg"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files?.[0])}
          disabled={uploading}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
        >
          {uploading ? `Uploading ${uploadProgress}%...` : 'Select Image'}
        </button>
      </div>

      {uploading ? (
        <div className="mt-3">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-indigo-600 transition-all duration-200"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      ) : null}

      {uploadError ? (
        <div
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
          role="alert"
        >
          {uploadError}
        </div>
      ) : null}

      {/* Uploaded Files List */}
      <div className="mt-4 space-y-2.5">
        {attachments.length === 0 ? (
          <p className="py-2 text-center text-xs text-slate-400">
            No image attachments uploaded yet.
          </p>
        ) : (
          attachments.map((att) => (
            <div
              key={att._id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <a
                  href={taskService.getAttachmentUrl(task._id, att._id)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white"
                  title="Open full image"
                >
                  <img
                    src={taskService.getAttachmentUrl(task._id, att._id)}
                    alt={att.originalName}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <ImageIcon className="hidden h-4 w-4 text-slate-400" />
                </a>

                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-900">
                    {att.originalName}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span>{formatFileSize(att.size)}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-emerald-600">
                      <CheckCircle2 className="h-3 w-3" />
                      Uploaded
                    </span>
                    <span className="hidden sm:inline">
                      · {formatDateTimeDdMmYyyy(att.uploadedAt)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDelete(att._id, att.originalName)}
                disabled={deletingId === att._id}
                className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                title="Remove attachment"
                aria-label={`Remove ${att.originalName}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
