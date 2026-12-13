
import { useMemo } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ClipboardList, Clock3, Inbox, RotateCcw, Users } from 'lucide-react';
import { Link } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import ChartCard from '../../components/dashboard/ChartCard';
import StatCard from '../../components/dashboard/StatCard';
import TicketTable from '../../components/dashboard/TicketTable';
import useStaffTickets from '../../hooks/useStaffTickets';
import { USE_MOCK_API } from '../../services/config';
import { formatDateTime } from '../../utils/format';

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.12,
    },
  },
};

const revealUp = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function StaffDashboard() {
  const { assigned, queue, loading, error, refresh } = useStaffTickets();

  const visibleTickets = useMemo(() => [...assigned, ...queue], [assigned, queue]);

  const metrics = useMemo(() => ({
    inProgress: visibleTickets.filter((ticket) => ticket.status === 'IN_PROGRESS').length,
    resolved: visibleTickets.filter((ticket) => ['RESOLVED', 'CLOSED'].includes(ticket.status)).length,
  }), [visibleTickets]);

  const recent = useMemo(() => [...visibleTickets]
    .sort((left, right) => new Date(right.updated_at || right.created_at) - new Date(left.updated_at || left.created_at))
    .slice(0, 5), [visibleTickets]);

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        <PageHeading
          eyebrow="STAFF WORKSPACE"
          title="Good work starts with a clear queue."
          description="Review requests assigned to you, pick up unassigned work in your department, and keep students informed."
          action={
            <Link className="button button--primary" to="/staff/tickets">
              Open ticket queue <ArrowRight size={16} />
            </Link>
          }
        />
      </motion.div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <Notice kind="error">
            {error}{' '}
            <button type="button" className="text-button" onClick={refresh}>
              Retry
            </button>
          </Notice>
        </motion.div>
      )}

      {!error && USE_MOCK_API && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
        >
          <Notice kind="info">
            Prototype mode: the department queue is shared with student demo requests in this browser.
          </Notice>
        </motion.div>
      )}

      {/* Workload overview */}
      <motion.div
        className="ops-stats-grid"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {[
          {
            label: 'Assigned to me',
            value: loading ? '—' : assigned.length,
            note: 'Requests in your care',
            icon: ClipboardList,
            tone: 'sage',
          },
          {
            label: 'Department queue',
            value: loading ? '—' : queue.length,
            note: 'Unassigned requests',
            icon: Inbox,
            tone: 'sand',
          },
          {
            label: 'In progress',
            value: loading ? '—' : metrics.inProgress,
            note: 'Currently being handled',
            icon: RotateCcw,
            tone: 'blue',
          },
          {
            label: 'Resolved',
            value: loading ? '—' : metrics.resolved,
            note: 'Completed requests',
            icon: Clock3,
            tone: 'rose',
          },
        ].map((stat) => (
          <motion.div key={stat.label} variants={revealUp}>
            <StatCard {...stat} />
          </motion.div>
        ))}
      </motion.div>

      {/* Main dashboard */}
      <motion.div
        className="ops-dashboard-grid"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div
          className="ops-dashboard-grid__main"
          variants={revealUp}
        >
          <ChartCard
            title="Recent ticket activity"
            description="Latest updates across your assigned work and department queue."
            className="ops-dashboard-grid__main"
          >
            {loading ? (
              <div className="ops-loading">
                <span className="button-spinner" />
                Loading your queue...
              </div>
            ) : (
              <TicketTable
                tickets={recent}
                detailsBase="/staff/tickets"
                emptyTitle="Your queue is clear."
                emptyMessage="New requests for your department will appear here."
              />
            )}
          </ChartCard>
        </motion.div>

        <motion.aside
          className="ops-workload-card"
          variants={revealUp}
          whileHover={{ y: -4 }}
          transition={{ duration: 0.25 }}
        >
          <motion.span
            className="ops-workload-card__icon"
            initial={{ scale: 0.7, rotate: -15 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.55, duration: 0.6, ease: 'backOut' }}
          >
            <Users size={20} />
          </motion.span>

          <p className="eyebrow">YOUR DEPARTMENT</p>

          <h2>
            {visibleTickets.length
              ? visibleTickets[0].department || 'Support queue'
              : 'Support queue'}
          </h2>

          <p className="ops-workload-card__copy">
            You can see work assigned to you and requests awaiting assignment in your department.
          </p>

          <motion.div
            className="ops-workload-card__split"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            <motion.span variants={revealUp}>
              <strong>{loading ? '—' : assigned.length}</strong>
              <small>Assigned</small>
            </motion.span>

            <motion.span variants={revealUp}>
              <strong>{loading ? '—' : queue.length}</strong>
              <small>Unassigned</small>
            </motion.span>
          </motion.div>

          <Link to="/staff/tickets" className="ops-inline-link">
            Review queue <ArrowRight size={15} />
          </Link>
        </motion.aside>
      </motion.div>

      {/* Latest update */}
      { !loading && recent.length > 0 && (
        <motion.section
          className="ops-activity-strip"
          aria-label="Recent ticket update times"
          initial={{ opacity: 0, y: 12, clipPath: 'inset(0 0 100% 0)' }}
          animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }}
          transition={{
            delay: 0.55,
            duration: 0.7,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <Clock3 size={15} />
          <span>
            Last updated {formatDateTime(recent[0].updated_at || recent[0].created_at)}
          </span>
          <span className="ops-activity-strip__dot" />
          <span>Queue data is scoped to your staff account.</span>
        </motion.section>
      )}
    </>
  );
}
