import { Link } from 'react-router-dom';
import { Calendar, Clock, Paperclip, User } from 'lucide-react';
import { PriorityBadge, StatusBadge } from './Badge';
import { formatDdMmYyyy } from '../utils/date';
import { getInitials } from '../utils/formatters';

export default function TaskCard({ task }) {
  const assignee = task.assignedTo || task.createdBy;
  const attachmentCount = task.attachments?.length || 0;

  return (
    <Link
      to={`/tasks/${task._id}`}
      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
        </div>

        <h3 className="mt-3 line-clamp-2 text-sm font-semibold leading-snug text-slate-900 group-hover:text-indigo-600">
          {task.title}
        </h3>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
          {task.description?.trim() ? task.description : 'No description added yet.'}
        </p>
      </div>

      <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1" title="Due date">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>Due: {formatDdMmYyyy(task.dueDate)}</span>
          </span>
          <span className="inline-flex items-center gap-1" title="Created date">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>Created: {formatDdMmYyyy(task.createdAt)}</span>
          </span>
        </div>

        <div className="flex items-center justify-between pt-0.5">
          {assignee ? (
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-700">
                {getInitials(assignee.name)}
              </span>
              <span className="truncate text-xs font-medium text-slate-600">
                {assignee.name}
              </span>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
              <User className="h-3.5 w-3.5" />
              Unassigned
            </span>
          )}

          {attachmentCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              <Paperclip className="h-3 w-3" />
              {attachmentCount}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
