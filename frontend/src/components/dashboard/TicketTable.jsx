
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import TicketStatus from '../tickets/TicketStatus';
import { formatDate, titleCase } from '../../utils/format';

export default function TicketTable({ tickets, detailsBase, emptyTitle, emptyMessage, showAssignee = false }) {
  if (!tickets.length) {
    return (
      <div className="ops-empty">
        <span className="ops-empty__mark">0</span>
        <h3>{emptyTitle || 'No requests to show'}</h3>
        <p>{emptyMessage || 'Requests will appear here when they match this view.'}</p>
      </div>
    );
  }

  return (
    <div className="ops-table-wrap">
      <table className="ops-table">
        <thead>
          <tr>
            <th>Request</th>
            <th>Category</th>
            <th>AI Analysis</th>
            <th>Status</th>
            <th>Priority</th>
            <th>Submitted</th>
            {showAssignee && <th>Assigned to</th>}
            <th><span className="sr-only">Open request</span></th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => {
            const hasAnalysis = Boolean(
              ticket.ai_prediction || ticket.ai_analysis || ticket.ai_result
            );

            return (
              <tr key={ticket.id || ticket.ticket_id}>
                <td>
                  <strong className="ops-table__id">
                    {ticket.ticket_id || ticket.id}
                  </strong>
                  <span className="ops-table__title">
                    {ticket.title || ticket.summary || 'Student support request'}
                  </span>
                </td>

                <td>
                  <span className="ops-table__category">
                    {titleCase(ticket.category || 'General')}
                  </span>
                </td>

                <td>
                  <span className={`ops-ai-status ${hasAnalysis ? 'ops-ai-status--available' : 'ops-ai-status--missing'}`}>
                    <Sparkles size={13} />
                    {hasAnalysis ? 'Available' : 'Unavailable'}
                  </span>
                </td>

                <td><TicketStatus status={ticket.status} /></td>

                <td>
                  <span className={`ops-priority ops-priority--${String(ticket.priority || 'medium').toLowerCase()}`}>
                    {titleCase(ticket.priority || 'Medium')}
                  </span>
                </td>

                <td>{formatDate(ticket.created_at)}</td>

                {showAssignee && (
                  <td>
                    {typeof ticket.assigned_staff === 'string'
                      ? ticket.assigned_staff
                      : ticket.assigned_staff?.name || ticket.assignee?.name || ticket.assigned_staff_id || ticket.assignee_id || 'Unassigned'}
                  </td>
                )}

                <td>
                  <Link
                    className="ops-table__open"
                    to={`${detailsBase}/${encodeURIComponent(ticket.id || ticket.ticket_id)}`}
                    aria-label={`Open ${ticket.ticket_id || ticket.id}`}
                  >
                    <ArrowUpRight size={17} />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
