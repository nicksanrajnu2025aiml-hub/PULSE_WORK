import { Link } from 'react-router-dom';
import { Activity, ArrowRightLeft, FilePlus2, Pencil, PlusCircle } from 'lucide-react';
import { formatDateTimeDdMmYyyy } from '../utils/date';

const ACTION_ICONS = {
  created: PlusCircle,
  status_changed: ArrowRightLeft,
  priority_changed: ArrowRightLeft,
  updated: Pencil,
  attachment_added: FilePlus2,
};

export default function ActivityFeed({ events = [] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-semibold text-slate-900">Activity Feed</h2>
        </div>
        <span className="text-xs text-slate-400">{events.length} recent</span>
      </div>

      {events.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500">
          No activity recorded yet. Create or update a task to see live events.
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {events.map((event) => {
            const Icon = ACTION_ICONS[event.action] || Pencil;
            return (
              <li key={event._id || `${event.taskId}-${event.timestamp}`} className="flex gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs leading-snug text-slate-700">
                    <span className="font-medium text-slate-900">
                      {event.performedBy?.name || 'User'}
                    </span>{' '}
                    {event.message}
                  </p>
                  {event.taskTitle && event.taskId ? (
                    <Link
                      to={`/tasks/${event.taskId}`}
                      className="mt-0.5 block truncate text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      {event.taskTitle}
                    </Link>
                  ) : null}
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatDateTimeDdMmYyyy(event.timestamp)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
