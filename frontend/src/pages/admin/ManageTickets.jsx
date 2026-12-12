import { useMemo, useState } from 'react';
import { ListFilter, Search } from 'lucide-react';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import TicketTable from '../../components/dashboard/TicketTable';
import useAdminTickets from '../../hooks/useAdminTickets';
import { PRIORITIES, TICKET_STATUSES } from '../../utils/constants';
import { titleCase } from '../../utils/format';

export default function ManageTickets() {
  const { tickets, loading, error, refresh } = useAdminTickets();
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [assignment, setAssignment] = useState('all');
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => tickets.filter((ticket) => {
    if (status !== 'all' && ticket.status !== status) return false;
    if (priority !== 'all' && String(ticket.priority).toUpperCase() !== priority) return false;
    const assigned = Boolean(ticket.assigned_staff || ticket.assigned_staff_id || ticket.assignee || ticket.assignee_id);
    if (assignment === 'assigned' && !assigned) return false;
    if (assignment === 'unassigned' && assigned) return false;
    if (assignment === 'overdue' && !ticket.is_overdue) return false;
    return `${ticket.ticket_id} ${ticket.title} ${ticket.summary} ${ticket.category} ${ticket.department}`.toLowerCase().includes(query.toLowerCase());
  }), [tickets, status, priority, assignment, query]);

  return (
    <>
      <PageHeading eyebrow="OPERATIONS MANAGEMENT" title="All student requests." description="Review ticket status, priority, department, SLA status, and staff assignment. Open any ticket to assign, reassign, or re-route." />
      {error && (
        <Notice kind="error">
          {error}{' '}
          <button type="button" className="text-button" onClick={refresh}>Retry</button>
        </Notice>
      )}
      <section className="ops-filter-bar">
        <label className="ops-search"><Search size={16} /><span className="sr-only">Search all tickets</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search request, category, or department" /></label>
        <label className="ops-filter-select"><ListFilter size={15} /><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option>{TICKET_STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}</select></label>
        <label className="ops-filter-select"><span className="sr-only">Filter by priority</span><select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="all">All priorities</option>{PRIORITIES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}</select></label>
        <label className="ops-filter-select"><span className="sr-only">Filter by assignment</span><select value={assignment} onChange={(event) => setAssignment(event.target.value)}><option value="all">All assignments</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option><option value="overdue">Overdue SLA</option></select></label>
      </section>
      {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading operations data...</div> : (
        <section className="ops-panel">
          <div className="ops-panel__heading"><div><p className="eyebrow">REQUEST REGISTER</p><h2>{filtered.length} {filtered.length === 1 ? 'request' : 'requests'}</h2></div></div>
          <TicketTable tickets={filtered} detailsBase="/admin/tickets" showAssignee emptyTitle="No requests match this view." emptyMessage="Change the filters or search terms to see more requests." />
        </section>
      )}
    </>
  );
}
