import { useMemo, useState } from 'react';
import { ListFilter, Search } from 'lucide-react';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import TicketTable from '../../components/dashboard/TicketTable';
import useStaffTickets from '../../hooks/useStaffTickets';
import { PRIORITIES, TICKET_STATUSES } from '../../utils/constants';
import { titleCase } from '../../utils/format';

export default function AssignedTickets() {
  const { assigned, queue, loading, error } = useStaffTickets();
  const [view, setView] = useState('assigned');
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [query, setQuery] = useState('');
  const source = view === 'queue' ? queue : assigned;
  const filtered = useMemo(() => source.filter((ticket) => {
    if (status !== 'all' && ticket.status !== status) return false;
    if (priority !== 'all' && String(ticket.priority).toUpperCase() !== priority) return false;
    const searchable = `${ticket.ticket_id} ${ticket.title} ${ticket.summary} ${ticket.category}`.toLowerCase();
    return searchable.includes(query.toLowerCase());
  }), [source, status, priority, query]);

  return (
    <>
      <PageHeading eyebrow="TICKET MANAGEMENT" title="Your department queue." description="Filter by status or priority, then open a request to review the student's concern and take an authorised next step." />
      {error && <Notice kind="error">{error}</Notice>}

      <div className="ops-queue-tabs" role="tablist" aria-label="Staff ticket view">
        <button type="button" role="tab" aria-selected={view === 'assigned'} className={view === 'assigned' ? 'is-active' : ''} onClick={() => setView('assigned')}>Assigned to me <span>{assigned.length}</span></button>
        <button type="button" role="tab" aria-selected={view === 'queue'} className={view === 'queue' ? 'is-active' : ''} onClick={() => setView('queue')}>Department queue <span>{queue.length}</span></button>
      </div>

      <section className="ops-filter-bar" aria-label="Ticket filters">
        <label className="ops-search"><Search size={16} /><span className="sr-only">Search tickets</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by request ID or topic" /></label>
        <label className="ops-filter-select"><ListFilter size={15} /><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option>{TICKET_STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}</select></label>
        <label className="ops-filter-select"><span className="sr-only">Filter by priority</span><select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="all">All priorities</option>{PRIORITIES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}</select></label>
      </section>

      {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading requests...</div> : (
        <section className="ops-panel">
          <div className="ops-panel__heading"><div><p className="eyebrow">{view === 'assigned' ? 'MY ASSIGNMENTS' : 'UNASSIGNED WORK'}</p><h2>{filtered.length} {filtered.length === 1 ? 'request' : 'requests'}</h2></div></div>
          <TicketTable
            tickets={filtered}
            detailsBase="/staff/tickets"
            emptyTitle={query || status !== 'all' || priority !== 'all' ? 'No requests match these filters.' : view === 'assigned' ? 'Nothing assigned to you yet.' : 'The department queue is clear.'}
            emptyMessage={query || status !== 'all' || priority !== 'all' ? 'Adjust your search or filters to see more requests.' : 'Requests will appear here when they are routed to your department.'}
          />
        </section>
      )}
    </>
  );
}
