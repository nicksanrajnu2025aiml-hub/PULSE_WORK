export default function LoadingSpinner({ size = 'md', label = 'Loading...' }) {
  const sizes = {
    sm: 'h-4 w-4 border-2',
    md: 'h-6 w-6 border-2',
    lg: 'h-9 w-9 border-[3px]',
  };

  return (
    <div className="flex flex-col items-center justify-center gap-2.5 py-6 text-slate-500">
      <div
        className={`${sizes[size] || sizes.md} animate-spin rounded-full border-slate-200 border-t-indigo-600`}
        role="status"
        aria-label={label}
      />
      {label ? <span className="text-xs font-medium text-slate-500">{label}</span> : null}
    </div>
  );
}
