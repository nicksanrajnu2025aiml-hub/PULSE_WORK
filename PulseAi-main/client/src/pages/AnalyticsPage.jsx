import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  Plus,
} from 'lucide-react';
import { taskService } from '../services/taskService';
import { extractErrorMessage } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

const STATUS_BAR_COLORS = {
  'To do': 'bg-slate-400',
  Doing: 'bg-sky-500',
  Done: 'bg-emerald-500',
};

const PRIORITY_BAR_COLORS = {
  Low: 'bg-slate-400',
  Medium: 'bg-indigo-500',
  High: 'bg-amber-500',
  Urgent: 'bg-rose-500',
};

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await taskService.getAnalytics();
        if (active) setAnalytics(data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load analytics.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white py-16">
        <LoadingSpinner size="lg" label="Calculating workspace analytics..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const summary = analytics?.summary || {
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    highPriorityTasks: 0,
    completionPercentage: 0,
  };

  const statusDistribution = analytics?.statusDistribution || [];
  const priorityDistribution = analytics?.priorityDistribution || [];
  const activityOverTime = analytics?.activityOverTime || [];

  const kpis = [
    {
      label: 'Total Tasks',
      value: summary.totalTasks,
      icon: ClipboardList,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Completed Tasks',
      value: summary.completedTasks,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Pending (To Do)',
      value: summary.pendingTasks,
      icon: Clock,
      tone: 'bg-slate-100 text-slate-600',
    },
    {
      label: 'In Progress',
      value: summary.inProgressTasks,
      icon: Flame,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'High / Urgent Priority',
      value: summary.highPriorityTasks,
      icon: AlertTriangle,
      tone: 'bg-amber-50 text-amber-600',
    },
  ];

  const maxActivityCount = Math.max(
    1,
    ...activityOverTime.map((d) => Math.max(d.tasksCreated, d.events))
  );

  // SVG Ring Gauge calculations
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (summary.completionPercentage / 100) * circumference;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Analytics</h1>
        <p className="mt-1 text-sm text-slate-500">
          Real-time task throughput, priority balance, and activity trends from MongoDB.
        </p>
      </div>

      {summary.totalTasks === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No analytics data yet"
          description="Create and update tasks on the Tasks dashboard to populate completion rates, status distributions, and activity charts."
          action={
            <Link
              to="/tasks"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Go to Tasks
            </Link>
          }
        />
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.tone}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-slate-900">{kpi.value}</p>
                </div>
              );
            })}
          </div>

          {/* Completion Gauge + Status + Priority */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Completion Percentage Ring */}
            <section className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="self-start text-sm font-semibold text-slate-900">
                Task Completion Rate
              </h2>
              <div className="relative my-5 flex items-center justify-center">
                <svg className="h-36 w-36 -rotate-90" viewBox="0 0 128 128">
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="12"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke="#4f46e5"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-2xl font-bold text-slate-900">
                    {summary.completionPercentage}%
                  </span>
                  <p className="text-[11px] text-slate-500">Completed</p>
                </div>
              </div>
              <p className="text-center text-xs text-slate-500">
                {summary.completedTasks} of {summary.totalTasks} total tasks marked as Done
              </p>
            </section>

            {/* Status Distribution */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-slate-900">Status Distribution</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Breakdown across To do, Doing, and Done
              </p>
              <div className="mt-5 space-y-4">
                {statusDistribution.map((item) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{item.label}</span>
                      <span className="text-slate-500">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          STATUS_BAR_COLORS[item.label] || 'bg-indigo-500'
                        }`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Priority Distribution */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-slate-900">Priority Distribution</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Workload allocation by urgency level
              </p>
              <div className="mt-5 space-y-3.5">
                {priorityDistribution.map((item) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{item.label}</span>
                      <span className="text-slate-500">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          PRIORITY_BAR_COLORS[item.label] || 'bg-indigo-500'
                        }`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Task Activity Over Time Chart */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Task Activity Over Time</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Daily tasks created and total activity events
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" />
                  Tasks Created
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-sky-400" />
                  Activity Events
                </span>
              </div>
            </div>

            {activityOverTime.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">
                No time-series activity available yet.
              </p>
            ) : (
              <div className="mt-6 flex items-end gap-3 overflow-x-auto pb-2">
                {activityOverTime.map((day) => {
                  const createdHeight = Math.max(
                    6,
                    Math.round((day.tasksCreated / maxActivityCount) * 140)
                  );
                  const eventHeight = Math.max(
                    6,
                    Math.round((day.events / maxActivityCount) * 140)
                  );

                  return (
                    <div
                      key={day.date}
                      className="flex min-w-[68px] flex-1 flex-col items-center gap-2"
                    >
                      <div className="flex h-40 items-end gap-1.5">
                        <div className="flex flex-col items-center gap-1">
                          <span className="text-[10px] font-medium text-slate-500">
                            {day.tasksCreated}
                          </span>
                          <div
                            className="w-4 rounded-t-md bg-indigo-600 transition-all"
                            style={{ height: `${day.tasksCreated === 0 ? 4 : createdHeight}px` }}
                            title={`${day.tasksCreated} task(s) created on ${day.date}`}
                          />
                        </div>
                        <div className="flex flex-col items-center gap-1">
                          <span className="text-[10px] font-medium text-slate-500">
                            {day.events}
                          </span>
                          <div
                            className="w-4 rounded-t-md bg-sky-400 transition-all"
                            style={{ height: `${day.events === 0 ? 4 : eventHeight}px` }}
                            title={`${day.events} event(s) on ${day.date}`}
                          />
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">{day.date}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
