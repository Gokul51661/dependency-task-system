const StatCard = ({ label, value, accentClass = 'text-slate-900' }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
    <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
    <p className={`mt-1.5 text-2xl font-bold ${accentClass}`}>{value}</p>
  </div>
);

export default StatCard;
