const AlertBanner = ({ type = 'error', message, onClose }) => {
  if (!message) return null;

  const isSuccess = type === 'success';
  const containerStyles = isSuccess
    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
    : 'border-rose-200 bg-rose-50 text-rose-800';

  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${containerStyles}`}
      role="alert"
    >
      <p className="font-medium">{message}</p>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold opacity-75 hover:opacity-100"
          aria-label="Dismiss alert"
        >
          Dismiss
        </button>
      )}
    </div>
  );
};

export default AlertBanner;
