import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { formatDateTime } from '../utils/taskHelpers';

const TaskCard = ({ task, actions }) => {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <Link
            to={`/tasks/${task.id}`}
            className="text-base font-semibold text-slate-900 hover:text-indigo-600"
          >
            {task.title}
          </Link>
          <StatusBadge status={task.effectiveStatus} />
        </div>

        {task.description ? (
          <p className="mt-2 text-sm text-slate-600 line-clamp-2">{task.description}</p>
        ) : (
          <p className="mt-2 text-sm italic text-slate-400">No description provided</p>
        )}

        <div className="mt-4 space-y-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-slate-500">Depends On:</span>
            <span className="font-semibold text-slate-800">
              {task.dependency ? task.dependency.title : 'None (Independent)'}
            </span>
          </div>

          {task.dependency && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-500">Dependency Status:</span>
              <StatusBadge status={task.dependencyStatus} />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-slate-500">Execution State:</span>
            <span
              className={`font-semibold ${
                task.effectiveStatus === 'COMPLETED'
                  ? 'text-emerald-700'
                  : task.isBlocked
                  ? 'text-rose-700'
                  : 'text-indigo-700'
              }`}
            >
              {task.statusMessage}
            </span>
          </div>

          {task.assignedTo && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-500">Assigned Executor:</span>
              <span className="font-medium text-slate-800">{task.assignedTo.name}</span>
            </div>
          )}

          {task.completedAt && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-500">Completed At:</span>
              <span className="text-slate-700">{formatDateTime(task.completedAt)}</span>
            </div>
          )}
        </div>
      </div>

      {actions && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {actions}
        </div>
      )}
    </div>
  );
};

export default TaskCard;
