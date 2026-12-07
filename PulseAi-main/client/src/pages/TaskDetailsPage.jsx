import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Edit3,
  Save,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { taskService } from '../services/taskService';
import { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import AttachmentsPanel from '../components/AttachmentsPanel';
import AiSummaryCard from '../components/AiSummaryCard';
import AskDocumentsCard from '../components/AskDocumentsCard';
import ConfirmModal from '../components/ConfirmModal';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatDateTimeDdMmYyyy, formatDdMmYyyy, toInputDateValue } from '../utils/date';

const STATUS_OPTIONS = ['To do', 'Doing', 'Done'];
const PRIORITY_OPTIONS = ['Low', 'Medium', 'High', 'Urgent'];

export default function TaskDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    status: 'To do',
    priority: 'Medium',
    dueDate: '',
  });
  const [titleError, setTitleError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await taskService.getTaskById(id);
      setTask(data);
      setEditForm({
        title: data.title || '',
        description: data.description || '',
        status: data.status || 'To do',
        priority: data.priority || 'Medium',
        dueDate: toInputDateValue(data.dueDate),
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load task details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const trimmed = editForm.title.trim();
    if (trimmed.length < 3 || trimmed.length > 120) {
      setTitleError('Title must be 3-120 characters');
      return;
    }
    setTitleError('');
    setSaving(true);
    try {
      const updated = await taskService.updateTask(task._id, {
        title: trimmed,
        description: editForm.description.trim(),
        status: editForm.status,
        priority: editForm.priority,
        dueDate: editForm.dueDate || null,
      });
      setTask(updated);
      setIsEditing(false);
      addToast('Task updated successfully.', 'success');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to update task.');
      if (msg === 'Title must be 3-120 characters') {
        setTitleError(msg);
      } else {
        addToast(msg, 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTask = async () => {
    setDeleting(true);
    try {
      await taskService.deleteTask(task._id);
      addToast('Task and associated files deleted.', 'info');
      navigate('/tasks', { replace: true });
    } catch (err) {
      addToast(extractErrorMessage(err, 'Failed to delete task.'), 'error');
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white py-16">
        <LoadingSpinner size="lg" label="Loading task workspace..." />
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="space-y-4">
        <Link
          to="/tasks"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tasks
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {error || 'Task not found.'}
        </div>
      </div>
    );
  }

  const orderedActivity = [...(task.activity || [])].sort(
    (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
  );

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/tasks"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Tasks</span>
        </Link>

        <div className="flex items-center gap-2">
          {!isEditing ? (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Task</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Section: Task Details + Edit + History */}
        <div className="space-y-6 lg:col-span-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            {isEditing ? (
              <form onSubmit={handleSaveEdit} className="space-y-4" noValidate>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-semibold text-slate-900">Edit Task Details</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      setTitleError('');
                      setEditForm({
                        title: task.title || '',
                        description: task.description || '',
                        status: task.status || 'To do',
                        priority: task.priority || 'Medium',
                        dueDate: toInputDateValue(task.dueDate),
                      });
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <label htmlFor="edit-title" className="block text-xs font-medium text-slate-700">
                    Title
                  </label>
                  <input
                    id="edit-title"
                    type="text"
                    value={editForm.title}
                    onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  {titleError ? (
                    <p className="mt-1 text-xs font-medium text-rose-600">{titleError}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="edit-description"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Description
                  </label>
                  <textarea
                    id="edit-description"
                    rows={5}
                    value={editForm.description}
                    onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="edit-status" className="block text-xs font-medium text-slate-700">
                      Status
                    </label>
                    <select
                      id="edit-status"
                      value={editForm.status}
                      onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-priority"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Priority
                    </label>
                    <select
                      id="edit-priority"
                      value={editForm.priority}
                      onChange={(e) => setEditForm((f) => ({ ...f, priority: e.target.value }))}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      {PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="edit-due" className="block text-xs font-medium text-slate-700">
                      Due date
                    </label>
                    <input
                      id="edit-due"
                      type="date"
                      value={editForm.dueDate}
                      onChange={(e) => setEditForm((f) => ({ ...f, dueDate: e.target.value }))}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={task.status} />
                  <PriorityBadge priority={task.priority} />
                </div>

                <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">
                  {task.title}
                </h1>

                <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs text-slate-600 sm:grid-cols-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-[11px] text-slate-400">Due Date</p>
                      <p className="font-medium text-slate-800">{formatDdMmYyyy(task.dueDate)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-[11px] text-slate-400">Created</p>
                      <p className="font-medium text-slate-800">{formatDdMmYyyy(task.createdAt)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-[11px] text-slate-400">Owner</p>
                      <p className="truncate font-medium text-slate-800">
                        {task.createdBy?.name || 'Member'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Description
                  </h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {task.description?.trim()
                      ? task.description
                      : 'No description provided for this task.'}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* Task Activity History */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
              Task Activity History
            </h2>
            {orderedActivity.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No history events yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {orderedActivity.map((act) => (
                  <li key={act._id} className="flex items-start justify-between gap-3 text-xs">
                    <div className="text-slate-700">
                      <span className="font-medium text-slate-900">
                        {act.performedBy?.name || 'User'}
                      </span>{' '}
                      {act.message}
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {formatDateTimeDdMmYyyy(act.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Section: Attachments + AI Features */}
        <div className="space-y-6 lg:col-span-6">
          <AttachmentsPanel task={task} onTaskUpdated={setTask} />
          <AiSummaryCard task={task} onTaskUpdated={setTask} />
          <AskDocumentsCard task={task} onTaskUpdated={setTask} />
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmDeleteOpen}
        title="Delete this task?"
        message={`"${task.title}" and all uploaded attachments and documents will be permanently removed.`}
        confirmLabel="Delete Task"
        loading={deleting}
        onConfirm={handleDeleteTask}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
