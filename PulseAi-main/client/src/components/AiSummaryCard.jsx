import { useState } from 'react';
import { AlertCircle, RefreshCw, Sparkles } from 'lucide-react';
import { taskService } from '../services/taskService';
import { extractErrorMessage } from '../services/api';
import { formatDateTimeDdMmYyyy } from '../utils/date';

export default function AiSummaryCard({ task, onTaskUpdated }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [providerLabel, setProviderLabel] = useState('');

  const existingSummary = task.aiSummary?.content || '';
  const summaryMode = task.aiSummary?.mode || null;

  const handleSummarise = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await taskService.generateSummary(task._id);
      setProviderLabel(result.providerLabel || '');
      if (result.task) {
        onTaskUpdated(result.task);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate AI summary.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">AI Summary</h2>
            <p className="text-[11px] text-slate-500">
              Synthesizes task description, attachments, and context
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSummarise}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-2xs transition hover:bg-indigo-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Summarising...' : 'Summarise'}</span>
        </button>
      </div>

      {error ? (
        <div
          className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="mt-4">
        {loading ? (
          <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-slate-200" />
          </div>
        ) : existingSummary ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                  summaryMode === 'fallback'
                    ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                    : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                }`}
              >
                {providerLabel ||
                  (summaryMode === 'fallback'
                    ? 'Extractive Fallback (No AI API key configured)'
                    : `AI Provider (${summaryMode})`)}
              </span>

              {task.aiSummary?.generatedAt ? (
                <span className="text-[11px] text-slate-400">
                  {formatDateTimeDdMmYyyy(task.aiSummary.generatedAt)}
                </span>
              ) : null}
            </div>

            <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
              {existingSummary}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
            <p className="text-xs text-slate-500">
              Summary preview: Click <span className="font-medium text-slate-700">Summarise</span>{' '}
              to generate an overview of this task&apos;s description and files.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
