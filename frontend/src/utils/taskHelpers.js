export const getStatusStyles = (status) => {
  switch (status) {
    case 'COMPLETED':
      return {
        badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
        dot: 'bg-emerald-500',
        label: 'COMPLETED',
      };
    case 'BLOCKED':
      return {
        badge: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20',
        dot: 'bg-rose-500',
        label: 'BLOCKED',
      };
    case 'IN_PROGRESS':
      return {
        badge: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20',
        dot: 'bg-sky-500',
        label: 'IN_PROGRESS',
      };
    case 'PENDING':
    default:
      return {
        badge: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
        dot: 'bg-amber-500',
        label: 'PENDING',
      };
  }
};

export const extractErrorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.message || error?.message || fallback;

export const formatDateTime = (isoDate) => {
  if (!isoDate) return '—';
  return new Date(isoDate).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};
