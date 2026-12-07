const STATUS_STYLES = {
  'To do': 'bg-slate-100 text-slate-700 border-slate-200',
  Doing: 'bg-sky-50 text-sky-700 border-sky-200',
  Done: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const STATUS_DOTS = {
  'To do': 'bg-slate-400',
  Doing: 'bg-sky-500',
  Done: 'bg-emerald-500',
};

const PRIORITY_STYLES = {
  Low: 'bg-slate-50 text-slate-600 border-slate-200',
  Medium: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200',
};

const PRIORITY_DOTS = {
  Low: 'bg-slate-400',
  Medium: 'bg-indigo-500',
  High: 'bg-amber-500',
  Urgent: 'bg-rose-500',
};

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        STATUS_STYLES[status] || STATUS_STYLES['To do']
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOTS[status] || STATUS_DOTS['To do']}`} />
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${
        PRIORITY_STYLES[priority] || PRIORITY_STYLES.Medium
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[priority] || PRIORITY_DOTS.Medium}`} />
      {priority}
    </span>
  );
}
