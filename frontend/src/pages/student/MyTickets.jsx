
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { motion } from 'motion/react';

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
  const { tickets, ticketsLoading, ticketsError, refreshTickets } = useAppData();

  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const location = useLocation();

  const filtered = useMemo(
    () =>
      [...tickets]
        .filter((ticket) => {
          if (filter === 'active') {
            return !['RESOLVED', 'CLOSED'].includes(ticket.status);
          }

          if (filter === 'resolved') {
            return ['RESOLVED', 'CLOSED'].includes(ticket.status);
          }

          return true;
        })
        .filter((ticket) =>
          `${ticket.ticket_id} ${ticket.title} ${ticket.category} ${ticket.summary}`
            .toLowerCase()
            .includes(query.toLowerCase())
        )
        .sort(
          (a, b) =>
            new Date(b.created_at) - new Date(a.created_at)
        ),
    [tickets, filter, query]
  );

  const getCount = (value) => {
    if (value === 'all') return tickets.length;

    if (value === 'active') {
      return tickets.filter(
        (ticket) => !['RESOLVED', 'CLOSED'].includes(ticket.status)
      ).length;
    }

    return tickets.filter(
      (ticket) => ['RESOLVED', 'CLOSED'].includes(ticket.status)
    ).length;
  };

  return (
    <>
      {/* Heading reveal */}
      <motion.div
        initial={{ clipPath: 'inset(0 100% 0 0)' }}
        animate={{ clipPath: 'inset(0 0 0 0)' }}
        transition={{
          duration: 0.95,
          ease: [0.76, 0, 0.24, 1],
        }}
      >
        <PageHeading
          eyebrow="YOUR REQUEST HISTORY"
          title="My requests"
          description="Every concern you've shared, with its latest status and the steps taken so far."
          action={
            <Link to="/app/submit" className="button button--primary">
              <Plus size={17} /> New request
            </Link>
          }
        />
      </motion.div>

      {/* Confirmation notice */}
      {location.state?.fromConfirmation && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
        >
          <Notice
            kind="success"
            className="ticket-created-notice"
          >
            <strong>
              Your request
              {location.state.createdIds?.length === 1 ? '' : 's'}{' '}
              {location.state.createdIds?.length === 1 ? 'has' : 'have'} been
              created.
            </strong>{' '}
            {location.state.createdIds?.join(' · ')}. You can follow each one
            from here.
          </Notice>
        </motion.div>
      )}

      {ticketsError && (
        <Notice kind="error">
          {ticketsError}{' '}
          <button type="button" className="text-button" onClick={refreshTickets}>
            Retry
          </button>
        </Notice>
      )}

      {ticketsLoading && (
        <div className="loading-strip">
          <span className="button-spinner" />
          Loading your requests from the support service…
        </div>
      )}

      {/* Toolbar reveal */}
      <motion.section
        className="tickets-toolbar"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.7,
          delay: 0.15,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <div
          className="filter-tabs"
          role="tablist"
          aria-label="Filter requests"
        >
          {filters.map((item) => (
            <motion.button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={filter === item.value}
              className={
                filter === item.value
                  ? 'filter-tab is-active'
                  : 'filter-tab'
              }
              onClick={() => setFilter(item.value)}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.2 }}
            >
              {item.label}
              <span>{getCount(item.value)}</span>
            </motion.button>
          ))}
        </div>

        <motion.div
          className="ticket-search"
          whileFocus={{ scale: 1.01 }}
          transition={{ duration: 0.2 }}
        >
          <Search size={16} />

          <input
            aria-label="Search requests"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by topic or ID"
          />

          <SlidersHorizontal size={15} />
        </motion.div>
      </motion.section>

      {/* Individual request card reveals */}
      {filtered.length ? (
        <motion.div
          className="ticket-list ticket-list--full"
          layout
        >
          {filtered.map((ticket, index) => (
            <motion.div
              key={ticket.id}
              layout
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.65,
                delay: Math.min(index * 0.1, 0.3),
                ease: [0.22, 1, 0.36, 1],
                layout: {
                  duration: 0.4,
                  ease: 'easeOut',
                },
              }}
            >
              <TicketCard ticket={ticket} />
            </motion.div>
          ))}
        </motion.div>
      ) : (
        /* Empty state reveal */
        <motion.div
          className="empty-panel empty-panel--large"
          initial={{
            opacity: 0,
            clipPath: 'inset(0 0 30% 0)',
          }}
          animate={{
            opacity: 1,
            clipPath: 'inset(0 0 0% 0)',
          }}
          transition={{
            duration: 0.75,
            ease: [0.76, 0, 0.24, 1],
          }}
        >
          <span className="empty-panel__icon">
            <ClipboardList size={23} />
          </span>

          <h3>
            {query
              ? 'No matching requests.'
              : 'Nothing in this view yet.'}
          </h3>

          <p>
            {query
              ? 'Try a different keyword or clear your search.'
              : 'When you share a concern and confirm it, your request will appear here.'}
          </p>

          {query ? (
            <button
              type="button"
              className="button button--outline"
              onClick={() => setQuery('')}
            >
              Clear search
            </button>
          ) : (
            <Link to="/app/submit" className="button button--primary">
              Share a concern <ArrowRight size={16} />
            </Link>
          )}
        </motion.div>
      )}

      {/* Bottom note */}
      <motion.div
        className="tickets-bottom-note"
        initial={{ opacity: 0, x: -15 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{
          duration: 0.7,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <span className="note-mark">i</span>
        <span>
          Ticket status and priority are shown as recorded by the support
          workflow. AI priority suggestions may be reviewed by authorised
          staff.
        </span>
      </motion.div>
    </>
  );
}
