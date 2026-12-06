import { getStatusStyles } from '../utils/taskHelpers';

const StatusBadge = ({ status }) => {
  const styles = getStatusStyles(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide ${styles.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
      {styles.label}
    </span>
  );
};

export default StatusBadge;
