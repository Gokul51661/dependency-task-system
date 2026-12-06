import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { executeTaskApi, getAvailableTasksApi } from '../api/taskApi';
import { useAuth } from '../context/AuthContext';
import AlertBanner from '../components/AlertBanner';
import Loader from '../components/Loader';
import StatCard from '../components/StatCard';
import TaskCard from '../components/TaskCard';
import { extractErrorMessage } from '../utils/taskHelpers';

const FILTER_OPTIONS = [
  { key: 'ALL', label: 'All Tasks' },
  { key: 'ELIGIBLE', label: 'Ready to Execute' },
  { key: 'BLOCKED', label: 'Blocked' },
  { key: 'ASSIGNED', label: 'Assigned to Me' },
  { key: 'COMPLETED', label: 'Completed' },
];

const ExecutorDashboard = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [executingId, setExecutingId] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchTasks = useCallback(async () => {
    setError('');
    try {
      const response = await getAvailableTasksApi();
      setTasks(response.data.tasks || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load available tasks.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const stats = useMemo(() => {
    return {
      available: tasks.length,
      assigned: tasks.filter((t) => t.assignedTo?.id === user?.id).length,
      blocked: tasks.filter((t) => t.effectiveStatus === 'BLOCKED').length,
      ready: tasks.filter((t) => t.isEligible).length,
      completed: tasks.filter((t) => t.effectiveStatus === 'COMPLETED').length,
    };
  }, [tasks, user]);

  const filteredTasks = useMemo(() => {
    switch (filter) {
      case 'ELIGIBLE':
        return tasks.filter((t) => t.isEligible);
      case 'BLOCKED':
        return tasks.filter((t) => t.isBlocked);
      case 'ASSIGNED':
        return tasks.filter((t) => t.assignedTo?.id === user?.id);
      case 'COMPLETED':
        return tasks.filter((t) => t.effectiveStatus === 'COMPLETED');
      case 'ALL':
      default:
        return tasks;
    }
  }, [tasks, filter, user]);

  const handleExecute = async (taskId) => {
    setError('');
    setSuccess('');
    setExecutingId(taskId);

    try {
      const res = await executeTaskApi(taskId);
      setSuccess(res.message || 'Task executed and marked as COMPLETED.');
      await fetchTasks();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to execute task.'));
      await fetchTasks();
    } finally {
      setExecutingId(null);
    }
  };

  if (loading) {
    return <Loader label="Loading available tasks..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Executor Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Execute eligible tasks. Tasks with incomplete dependencies remain blocked until their prerequisite completes.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchTasks}
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Available" value={stats.available} />
        <StatCard label="Assigned to Me" value={stats.assigned} accentClass="text-indigo-600" />
        <StatCard label="Ready to Execute" value={stats.ready} accentClass="text-amber-600" />
        <StatCard label="Blocked" value={stats.blocked} accentClass="text-rose-600" />
        <StatCard label="Completed" value={stats.completed} accentClass="text-emerald-600" />
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTER_OPTIONS.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => setFilter(option.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === option.key
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {filteredTasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900">No tasks match this view</h2>
          <p className="mt-1 text-sm text-slate-600">
            Check another filter or wait for a creator to publish new tasks.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTasks.map((task) => {
            const isExecuting = executingId === task.id;
            const isCompleted = task.effectiveStatus === 'COMPLETED';
            const disabled = !task.isEligible || isExecuting || isCompleted;

            return (
              <TaskCard
                key={task.id}
                task={task}
                actions={
                  <div className="flex w-full flex-col gap-2">
                    {task.isBlocked && (
                      <p className="text-xs font-medium text-rose-700">
                        Blocked: Complete &ldquo;{task.dependency?.title}&rdquo; first.
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/tasks/${task.id}`}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                      >
                        View Details →
                      </Link>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleExecute(task.id)}
                        title={
                          task.isBlocked
                            ? 'Waiting for dependency completion'
                            : isCompleted
                            ? 'Task already completed'
                            : 'Execute this task'
                        }
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                          isCompleted
                            ? 'cursor-default bg-emerald-100 text-emerald-700'
                            : task.isBlocked
                            ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60'
                        }`}
                      >
                        {isExecuting
                          ? 'Executing...'
                          : isCompleted
                          ? 'Completed'
                          : task.isBlocked
                          ? 'Blocked'
                          : 'Execute Task'}
                      </button>
                    </div>
                  </div>
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ExecutorDashboard;
