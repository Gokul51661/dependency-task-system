import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createTaskApi, getCreatedTasksApi } from '../api/taskApi';
import AlertBanner from '../components/AlertBanner';
import Loader from '../components/Loader';
import { extractErrorMessage } from '../utils/taskHelpers';

const CreateTaskPage = () => {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dependency, setDependency] = useState('');
  const [assignedTo, setAssignedTo] = useState('');

  const [existingTasks, setExistingTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadDependencies = async () => {
      try {
        const response = await getCreatedTasksApi();
        setExistingTasks(response.data.tasks || []);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load existing tasks for dependency selection.'));
      } finally {
        setLoadingTasks(false);
      }
    };
    loadDependencies();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
      };
      if (dependency) {
        payload.dependency = dependency;
      }
      if (assignedTo.trim()) {
        payload.assignedTo = assignedTo.trim();
      }

      await createTaskApi(payload);
      navigate('/creator/dashboard', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create task.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingTasks) {
    return <Loader label="Loading dependency options..." />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create New Task</h1>
          <p className="mt-1 text-sm text-slate-600">
            Define a task and optionally link an existing dependency.
          </p>
        </div>
        <Link
          to="/creator/dashboard"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back
        </Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-slate-700">
            Task Title <span className="text-rose-600">*</span>
          </label>
          <input
            id="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Prepare Documentation"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-medium text-slate-700">
            Description <span className="text-xs text-slate-400">(optional)</span>
          </label>
          <textarea
            id="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what needs to be completed..."
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="dependency" className="block text-sm font-medium text-slate-700">
            Dependency Task <span className="text-xs text-slate-400">(optional)</span>
          </label>
          <select
            id="dependency"
            value={dependency}
            onChange={(e) => setDependency(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">None — Ready immediately</option>
            {existingTasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title} ({task.effectiveStatus})
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">
            If selected, executors cannot execute this task until the dependency is COMPLETED.
          </p>
        </div>

        <div>
          <label htmlFor="assignedTo" className="block text-sm font-medium text-slate-700">
            Assigned Executor ID <span className="text-xs text-slate-400">(optional)</span>
          </label>
          <input
            id="assignedTo"
            type="text"
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            placeholder="Leave blank to make available to any EXECUTOR"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Link
            to="/creator/dashboard"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Creating...' : 'Create Task'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateTaskPage;
