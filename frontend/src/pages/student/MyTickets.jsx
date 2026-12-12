import { useMemo, useState } from 'react';
import { ArrowRight, ClipboardList, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import TicketCard from '../../components/tickets/TicketCard';
import { useAppData } from '../../context/AppDataContext';

const filters = [
  { label: 'All requests', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Resolved', value: 'resolved' },
];

export default function MyTickets() {
  const { tickets, ticketsLoading, ticketsError } = useAppData();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const location = useLocation();

  const filtered = useMemo(() => [...tickets]
    .filter((ticket) => {
      if (filter === 'active') return !['RESOLVED', 'CLOSED'].includes(ticket.status);
      if (filter === 'resolved') return ['RESOLVED', 'CLOSED'].includes(ticket.status);
      return true;
    })
    .filter((ticket) => `${ticket.ticket_id} ${ticket.title} ${ticket.category} ${ticket.summary}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)), [tickets, filter, query]);

  return (
    <>
      <PageHeading eyebrow="YOUR REQUEST HISTORY" title="My requests" description="Every concern you've shared, with its latest status and the steps taken so far." action={<Link to="/app/submit" className="button button--primary"><Plus size={17} /> New request</Link>} />
      {location.state?.fromConfirmation && <Notice kind="success" className="ticket-created-notice"><strong>Your request{location.state.createdIds?.length === 1 ? '' : 's'} {location.state.createdIds?.length === 1 ? 'has' : 'have'} been created.</strong> {location.state.createdIds?.join(' · ')}. You can follow each one from here.</Notice>}

      {ticketsError && <Notice kind="error">{ticketsError}</Notice>}
      {ticketsLoading && <div className="loading-strip"><span className="button-spinner" /> Loading your requests from the support service…</div>}
      <section className="tickets-toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Filter requests">{filters.map((item) => <button key={item.value} type="button" role="tab" aria-selected={filter === item.value} className={filter === item.value ? 'filter-tab is-active' : 'filter-tab'} onClick={() => setFilter(item.value)}>{item.label}<span>{item.value === 'all' ? tickets.length : item.value === 'active' ? tickets.filter((ticket) => !['RESOLVED', 'CLOSED'].includes(ticket.status)).length : tickets.filter((ticket) => ['RESOLVED', 'CLOSED'].includes(ticket.status)).length}</span></button>)}</div>
        <div className="ticket-search"><Search size={16} /><input aria-label="Search requests" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by topic or ID" /><SlidersHorizontal size={15} /></div>
      </section>

      {filtered.length ? <div className="ticket-list ticket-list--full">{filtered.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} />)}</div> : <div className="empty-panel empty-panel--large"><span className="empty-panel__icon"><ClipboardList size={23} /></span><h3>{query ? 'No matching requests.' : 'Nothing in this view yet.'}</h3><p>{query ? 'Try a different keyword or clear your search.' : 'When you share a concern and confirm it, your request will appear here.'}</p>{query ? <button type="button" className="button button--outline" onClick={() => setQuery('')}>Clear search</button> : <Link to="/app/submit" className="button button--primary">Share a concern <ArrowRight size={16} /></Link>}</div>}
      <div className="tickets-bottom-note"><span className="note-mark">i</span><span>Ticket status and priority are shown as recorded by the support workflow. AI priority suggestions may be reviewed by authorised staff.</span></div>
    </>
  );
}
