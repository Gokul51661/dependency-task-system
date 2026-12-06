import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCreatedTasksApi, updateTaskDependencyApi } from '../api/taskApi';
import AlertBanner from '../components/AlertBanner';
import Loader from '../components/Loader';
import StatCard from '../components/StatCard';
import TaskCard from '../components/TaskCard';
import { extractErrorMessage } from '../utils/taskHelpers';

const CreatorDashboard = () => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [selectedDependency, setSelectedDependency] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const fetchTasks = useCallback(async () => {
    setError('');
    try {
      const response = await getCreatedTasksApi();
      setTasks(response.data.tasks || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load created tasks.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const stats = useMemo(() => {
    return {
      total: tasks.length,
      pending: tasks.filter((t) => t.effectiveStatus === 'PENDING').length,
      blocked: tasks.filter((t) => t.effectiveStatus === 'BLOCKED').length,
      inProgress: tasks.filter((t) => t.effectiveStatus === 'IN_PROGRESS').length,
      completed: tasks.filter((t) => t.effectiveStatus === 'COMPLETED').length,
    };
  }, [tasks]);

  const startEditDependency = (task) => {
    setError('');
    setSuccess('');
    setEditingTaskId(task.id);
    setSelectedDependency(task.dependency?.id || '');
  };

  const handleUpdateDependency = async (taskId) => {
    setError('');
    setSuccess('');
    setUpdatingId(taskId);

    try {
      await updateTaskDependencyApi(taskId, selectedDependency || null);
      setSuccess('Task dependency updated successfully.');
      setEditingTaskId(null);
      await fetchTasks();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update task dependency.'));
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return <Loader label="Loading your created tasks..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Creator Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage tasks, configure dependencies, and monitor execution progress.
          </p>
        </div>

        <Link
          to="/creator/create"
          className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          + Create Task
        </Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Total Tasks" value={stats.total} />
        <StatCard label="Pending" value={stats.pending} accentClass="text-amber-600" />
        <StatCard label="Blocked" value={stats.blocked} accentClass="text-rose-600" />
        <StatCard label="In Progress" value={stats.inProgress} accentClass="text-sky-600" />
        <StatCard label="Completed" value={stats.completed} accentClass="text-emerald-600" />
      </div>

      {tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900">No tasks created yet</h2>
          <p className="mt-1 text-sm text-slate-600">
            Create your first task and optionally link it to another task as a dependency.
          </p>
          <Link
            to="/creator/create"
            className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Create Task
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tasks.map((task) => {
            const isEditing = editingTaskId === task.id;
            const eligibleDependencies = tasks.filter((candidate) => candidate.id !== task.id);

            return (
              <TaskCard
                key={task.id}
                task={task}
                actions={
                  <div className="w-full space-y-3">
                    {isEditing ? (
                      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                        <label
                          htmlFor={`dep-${task.id}`}
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Update Dependency
                        </label>
                        <select
                          id={`dep-${task.id}`}
                          value={selectedDependency}
                          onChange={(e) => setSelectedDependency(e.target.value)}
                          className="block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                        >
                          <option value="">No dependency (Independent)</option>
                          {eligibleDependencies.map((dep) => (
                            <option key={dep.id} value={dep.id}>
                              {dep.title} ({dep.effectiveStatus})
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={updatingId === task.id}
                            onClick={() => handleUpdateDependency(task.id)}
                            className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                          >
                            {updatingId === task.id ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTaskId(null)}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex w-full items-center justify-between gap-2">
                        <Link
                          to={`/tasks/${task.id}`}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                        >
                          View Details →
                        </Link>
                        {task.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => startEditDependency(task)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Edit Dependency
                          </button>
                        )}
                      </div>
                    )}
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

export default CreatorDashboard;
