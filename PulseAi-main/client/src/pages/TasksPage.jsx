import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, Clock3, Flame, Plus, SearchX } from 'lucide-react';
import { taskService } from '../services/taskService';
import { extractErrorMessage } from '../services/api';
import { useSearch } from '../context/SearchContext';
import { useDebounce } from '../hooks/useDebounce';
import TaskCard from '../components/TaskCard';
import ActivityFeed from '../components/ActivityFeed';
import CreateTaskModal from '../components/CreateTaskModal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

const STATUS_FILTERS = ['All', 'To do', 'Doing', 'Done'];
const PRIORITY_FILTERS = ['All', 'Low', 'Medium', 'High', 'Urgent'];

export default function TasksPage() {
  const { searchQuery, setSearchQuery } = useSearch();
  const debouncedSearch = useDebounce(searchQuery, 250);

  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    todo: 0,
    doing: 0,
    done: 0,
    highPriority: 0,
  });
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (priorityFilter !== 'All') params.priority = priorityFilter;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();

      const data = await taskService.getTasks(params);
      setTasks(data.tasks || []);
      setStats(
        data.stats || {
          total: 0,
          todo: 0,
          doing: 0,
          done: 0,
          highPriority: 0,
        }
      );
      setRecentActivity(data.recentActivity || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load tasks.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, debouncedSearch]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const statCards = [
    {
      label: 'Total Tasks',
      value: stats.total,
      icon: ClipboardList,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'To Do',
      value: stats.todo,
      icon: Clock3,
      tone: 'bg-slate-100 text-slate-600',
    },
    {
      label: 'In Progress',
      value: stats.doing,
      icon: Flame,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Completed',
      value: stats.done,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tasks</h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Organize deliverables, track progress, and inspect documents with AI.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          <span>Create Task</span>
        </button>
      </div>

      {/* Dashboard Statistics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">{card.value}</p>
              </div>
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.tone}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Status filters">
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                statusFilter === status
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Clear search: &ldquo;{searchQuery}&rdquo; ×
            </button>
          ) : null}

          <div className="flex items-center gap-2">
            <label htmlFor="priority-filter" className="text-xs font-medium text-slate-500">
              Priority:
            </label>
            <select
              id="priority-filter"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              {PRIORITY_FILTERS.map((prio) => (
                <option key={prio} value={prio}>
                  {prio}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Error State */}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Main Grid + Activity Feed */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <div className="xl:col-span-3">
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white py-12">
              <LoadingSpinner label="Loading tasks..." />
            </div>
          ) : tasks.length === 0 ? (
            <EmptyState
              icon={statusFilter !== 'All' || priorityFilter !== 'All' || searchQuery ? SearchX : ClipboardList}
              title="No tasks match your view"
              description={
                stats.total === 0
                  ? 'Create your first task to start organizing work and analyzing documents.'
                  : 'Try adjusting your status, priority, or search filters.'
              }
              action={
                stats.total === 0 ? (
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create Task
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('All');
                      setPriorityFilter('All');
                      setSearchQuery('');
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Reset filters
                  </button>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {tasks.map((task) => (
                <TaskCard key={task._id} task={task} />
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-1">
          <ActivityFeed events={recentActivity} />
        </div>
      </div>

      <CreateTaskModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={() => fetchTasks()}
      />
    </div>
  );
}
