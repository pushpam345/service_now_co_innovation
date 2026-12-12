import { useMemo } from 'react';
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

export default function StaffDashboard() {
  const { assigned, queue, loading, error } = useStaffTickets();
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
      <PageHeading eyebrow="STAFF WORKSPACE" title="Good work starts with a clear queue." description="Review requests assigned to you, pick up unassigned work in your department, and keep students informed." action={<Link className="button button--primary" to="/staff/tickets">Open ticket queue <ArrowRight size={16} /></Link>} />
      {error && <Notice kind="error">{error}</Notice>}
      {!error && USE_MOCK_API && <Notice kind="info">Prototype mode: the department queue is shared with student demo requests in this browser.</Notice>}
      <div className="ops-stats-grid">
        <StatCard label="Assigned to me" value={loading ? '—' : assigned.length} note="Requests in your care" icon={ClipboardList} tone="sage" />
        <StatCard label="Department queue" value={loading ? '—' : queue.length} note="Unassigned requests" icon={Inbox} tone="sand" />
        <StatCard label="In progress" value={loading ? '—' : metrics.inProgress} note="Currently being handled" icon={RotateCcw} tone="blue" />
        <StatCard label="Resolved" value={loading ? '—' : metrics.resolved} note="Completed requests" icon={Clock3} tone="rose" />
      </div>

      <div className="ops-dashboard-grid">
        <ChartCard title="Recent ticket activity" description="Latest updates across your assigned work and department queue." className="ops-dashboard-grid__main">
          {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading your queue...</div> : (
            <TicketTable
              tickets={recent}
              detailsBase="/staff/tickets"
              emptyTitle="Your queue is clear."
              emptyMessage="New requests for your department will appear here."
            />
          )}
        </ChartCard>

        <aside className="ops-workload-card">
          <span className="ops-workload-card__icon"><Users size={20} /></span>
          <p className="eyebrow">YOUR DEPARTMENT</p>
          <h2>{visibleTickets.length ? visibleTickets[0].department || 'Support queue' : 'Support queue'}</h2>
          <p className="ops-workload-card__copy">You can see work assigned to you and requests awaiting assignment in your department.</p>
          <div className="ops-workload-card__split">
            <span><strong>{loading ? '—' : assigned.length}</strong><small>Assigned</small></span>
            <span><strong>{loading ? '—' : queue.length}</strong><small>Unassigned</small></span>
          </div>
          <Link to="/staff/tickets" className="ops-inline-link">Review queue <ArrowRight size={15} /></Link>
        </aside>
      </div>

      {!loading && recent.length > 0 && (
        <section className="ops-activity-strip" aria-label="Recent ticket update times">
          <Clock3 size={15} />
          <span>Last updated {formatDateTime(recent[0].updated_at || recent[0].created_at)}</span>
          <span className="ops-activity-strip__dot" />
          <span>Queue data is scoped to your staff account.</span>
        </section>
      )}
    </>
  );
}
