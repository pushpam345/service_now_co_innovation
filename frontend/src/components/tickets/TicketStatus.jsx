import { STATUS_LABELS } from '../../utils/constants';

export default function TicketStatus({ status }) {
  const normalized = status || 'OPEN';
  return <span className={`status-pill status-pill--${normalized.toLowerCase()}`}><span className="status-pill__dot" />{STATUS_LABELS[normalized] || normalized}</span>;
}
