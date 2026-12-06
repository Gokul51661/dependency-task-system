const Loader = ({ fullScreen = false, label = 'Loading...' }) => {
  const wrapperClass = fullScreen
    ? 'flex min-h-screen flex-col items-center justify-center bg-slate-50 gap-3'
    : 'flex flex-col items-center justify-center py-12 gap-3';

  return (
    <div className={wrapperClass} role="status" aria-live="polite">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
};

export default Loader;
