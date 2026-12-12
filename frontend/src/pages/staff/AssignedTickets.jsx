
import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ListFilter, Search } from 'lucide-react';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import TicketTable from '../../components/dashboard/TicketTable';
import useStaffTickets from '../../hooks/useStaffTickets';
import { PRIORITIES, TICKET_STATUSES } from '../../utils/constants';
import { titleCase } from '../../utils/format';

export default function AssignedTickets() {
  const { assigned, queue, loading, error, refresh } = useStaffTickets();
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
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        <PageHeading
          eyebrow="TICKET MANAGEMENT"
          title="Your department queue."
          description="Filter by status or priority, then open a request to review the student's concern and take an authorised next step."
        />
      </motion.div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <Notice kind="error">
              {error}{' '}
              <button type="button" className="text-button" onClick={refresh}>
                Retry
              </button>
            </Notice>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Queue tabs */}
      <motion.div
        className="ops-queue-tabs"
        role="tablist"
        aria-label="Staff ticket view"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.6 }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={view === 'assigned'}
          className={view === 'assigned' ? 'is-active' : ''}
          onClick={() => setView('assigned')}
        >
          Assigned to me
          <motion.span
            key={assigned.length}
            initial={{ scale: 0.75 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            {assigned.length}
          </motion.span>
          {view === 'assigned' && (
            <motion.div
              className="staff-tab-indicator"
              layoutId="staff-tab-indicator"
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={view === 'queue'}
          className={view === 'queue' ? 'is-active' : ''}
          onClick={() => setView('queue')}
        >
          Department queue
          <motion.span
            key={queue.length}
            initial={{ scale: 0.75 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            {queue.length}
          </motion.span>
          {view === 'queue' && (
            <motion.div
              className="staff-tab-indicator"
              layoutId="staff-tab-indicator"
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            />
          )}
        </button>
      </motion.div>

      {/* Filters */}
      <motion.section
        className="ops-filter-bar"
        aria-label="Ticket filters"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.65 }}
      >
        <label className="ops-search">
          <Search size={16} />
          <span className="sr-only">Search tickets</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by request ID or topic"
          />
        </label>

        <label className="ops-filter-select">
          <ListFilter size={15} />
          <span className="sr-only">Filter by status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="all">All statuses</option>
            {TICKET_STATUSES.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)}
              </option>
            ))}
          </select>
        </label>

        <label className="ops-filter-select">
          <span className="sr-only">Filter by priority</span>
          <select
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
          >
            <option value="all">All priorities</option>
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)}
              </option>
            ))}
          </select>
        </label>
      </motion.section>

      {/* Results */}
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            key="loading"
            className="ops-loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <span className="button-spinner" />
            Loading requests...
          </motion.div>
        ) : (
          <motion.section
            key={view}
            className="ops-panel"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          >
            <div className="ops-panel__heading">
              <div>
                <p className="eyebrow">
                  {view === 'assigned' ? 'MY ASSIGNMENTS' : 'UNASSIGNED WORK'}
                </p>

                <motion.h2
                  key={filtered.length}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  {filtered.length} {filtered.length === 1 ? 'request' : 'requests'}
                </motion.h2>
              </div>
            </div>

            <TicketTable
              tickets={filtered}
              detailsBase="/staff/tickets"
              emptyTitle={
                query || status !== 'all' || priority !== 'all'
                  ? 'No requests match these filters.'
                  : view === 'assigned'
                    ? 'Nothing assigned to you yet.'
                    : 'The department queue is clear.'
              }
              emptyMessage={
                query || status !== 'all' || priority !== 'all'
                  ? 'Adjust your search or filters to see more requests.'
                  : 'Requests will appear here when they are routed to your department.'
              }
            />
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
