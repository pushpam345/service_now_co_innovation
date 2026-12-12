import { ArrowUpRight, CalendarDays } from 'lucide-react';
import { Link } from 'react-router';
import TicketStatus from './TicketStatus';
import { formatDate, titleCase } from '../../utils/format';

export default function TicketCard({ ticket, compact = false }) {
  return (
    <Link className={`ticket-card ${compact ? 'ticket-card--compact' : ''}`} to={`/app/tickets/${ticket.id}`}>
      <div className="ticket-card__main">
        <div className="ticket-card__meta"><span className="ticket-id">{ticket.ticket_id}</span><span className="meta-separator">·</span><span>{ticket.category}</span></div>
        <h3>{ticket.title}</h3>
        {!compact && <p>{ticket.summary || ticket.description}</p>}
        <div className="ticket-card__foot"><span><CalendarDays size={14} /> {formatDate(ticket.created_at)}</span><span className={`priority-text priority-text--${(ticket.priority || 'medium').toLowerCase()}`}><i /> {titleCase(ticket.priority || 'medium')} priority</span></div>
      </div>
      <div className="ticket-card__aside"><TicketStatus status={ticket.status} /><span className="ticket-card__arrow"><ArrowUpRight size={17} /></span></div>
    </Link>
  );
}
