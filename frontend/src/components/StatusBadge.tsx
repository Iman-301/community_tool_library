import type { RequestStatus } from '../types';

interface StatusBadgeProps {
  status: RequestStatus;
  isOverdue?: boolean;
}

const statusLabels: Record<RequestStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

export default function StatusBadge({ status, isOverdue }: StatusBadgeProps) {
  if (isOverdue && status === 'approved') {
    return <span className="badge badge-overdue">Overdue</span>;
  }
  return <span className={`badge badge-${status}`}>{statusLabels[status]}</span>;
}
