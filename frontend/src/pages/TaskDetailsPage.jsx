import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  executeTaskApi,
  getTaskByIdApi,
  getTaskDependencyStatusApi,
} from '../api/taskApi';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../routes/ProtectedRoute';
import AlertBanner from '../components/AlertBanner';
import Loader from '../components/Loader';
import StatusBadge from '../components/StatusBadge';
import { extractErrorMessage, formatDateTime } from '../utils/taskHelpers';

const TaskDetailsPage = () => {
  const { id } = useParams();
  const { user } = useAuth();

  const [task, setTask] = useState(null);
  const [depStatus, setDepStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadTaskDetails = useCallback(async () => {
    setError('');
    try {
      const taskRes = await getTaskByIdApi(id);
      setTask(taskRes.data.task);

      if (user?.role === 'EXECUTOR') {
        const depRes = await getTaskDependencyStatusApi(id);
        setDepStatus(depRes.data);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load task details.'));
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    loadTaskDetails();
  }, [loadTaskDetails]);

  const handleExecute = async () => {
    setError('');
    setSuccess('');
    setExecuting(true);
    try {
      const res = await executeTaskApi(id);
      setSuccess(res.message || 'Task executed and marked as COMPLETED.');
      await loadTaskDetails();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to execute task.'));
      await loadTaskDetails();
    } finally {
      setExecuting(false);
    }
  };

  if (loading) {
    return <Loader label="Loading task details..." />;
  }

  if (!task) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <AlertBanner type="error" message={error || 'Task not found.'} />
        <Link
          to={getHomePathForRole(user?.role)}
          className="inline-flex rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to={getHomePathForRole(user?.role)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          ← Back to Dashboard
        </Link>
        <StatusBadge status={task.effectiveStatus} />
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{task.title}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {task.description || 'No description provided.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Execution Status
            </p>
            <p className="mt-1 font-semibold text-slate-900">{task.statusMessage}</p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Persisted DB Status
            </p>
            <p className="mt-1 font-semibold text-slate-900">{task.status}</p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Created By
            </p>
            <p className="mt-1 font-medium text-slate-800">
              {task.createdBy?.name || '—'} ({task.createdBy?.email || '—'})
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Assigned To
            </p>
            <p className="mt-1 font-medium text-slate-800">
              {task.assignedTo ? `${task.assignedTo.name} (${task.assignedTo.email})` : 'Any Executor'}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Created At
            </p>
            <p className="mt-1 text-slate-700">{formatDateTime(task.createdAt)}</p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Completed At
            </p>
            <p className="mt-1 text-slate-700">{formatDateTime(task.completedAt)}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-semibold text-slate-900">Dependency Information</h2>
          {task.dependency ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-medium text-slate-800">Depends On: {task.dependency.title}</p>
                <p className="text-xs text-slate-500">
                  Dependency ID: {task.dependency.id}
                </p>
              </div>
              <StatusBadge status={depStatus?.dependencyStatus || task.dependencyStatus} />
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              This task has no dependency and is eligible for execution immediately.
            </p>
          )}
        </div>

        {user?.role === 'EXECUTOR' && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-sm font-medium text-slate-700">
              {task.isBlocked
                ? 'Execution blocked: Waiting for dependency completion.'
                : task.effectiveStatus === 'COMPLETED'
                ? 'Task completed successfully.'
                : 'Eligible for execution.'}
            </p>
            <button
              type="button"
              disabled={!task.isEligible || executing || task.effectiveStatus === 'COMPLETED'}
              onClick={handleExecute}
              className={`rounded-lg px-5 py-2 text-sm font-semibold transition ${
                task.effectiveStatus === 'COMPLETED'
                  ? 'cursor-default bg-emerald-100 text-emerald-700'
                  : task.isBlocked
                  ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60'
              }`}
            >
              {executing
                ? 'Executing...'
                : task.effectiveStatus === 'COMPLETED'
                ? 'Completed'
                : task.isBlocked
                ? 'Blocked'
                : 'Execute Task'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskDetailsPage;
