import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, BarChart3, CheckCircle2, Clock3, Inbox, TicketCheck } from 'lucide-react';
import { Link } from 'react-router';
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import ChartCard from '../../components/dashboard/ChartCard';
import StatCard from '../../components/dashboard/StatCard';
import TicketTable from '../../components/dashboard/TicketTable';
import { useAuth } from '../../context/AuthContext';
import useAdminTickets from '../../hooks/useAdminTickets';
import { fetchAnalyticsSummary } from '../../services/adminService';
import { USE_MOCK_API } from '../../services/config';
import { getTicketMetrics, formatResolutionTime } from '../../utils/analytics';

const PRIORITY_COLORS = ['#b86858', '#d2a74e', '#5b9182', '#8b9b92'];

export default function AdminDashboard() {
  const { token } = useAuth();
  const { tickets, loading: ticketsLoading, error: ticketsError, refresh: refreshTickets } = useAdminTickets();
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(!USE_MOCK_API);
  const [summaryError, setSummaryError] = useState('');

  const [summaryNonce, setSummaryNonce] = useState(0);

  const loadSummary = useCallback(() => {
    if (USE_MOCK_API) return;
    setSummaryLoading(true);
    setSummaryNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (USE_MOCK_API) return undefined;
    let active = true;
    fetchAnalyticsSummary(token)
      .then((data) => {
        if (active) {
          setSummary(data);
          setSummaryError('');
        }
      })
      .catch((err) => {
        if (active) setSummaryError(err.message || 'Could not load database analytics.');
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });
    return () => { active = false; };
  }, [token, summaryNonce]);

  const fallbackMetrics = useMemo(() => getTicketMetrics(tickets), [tickets]);
  const loading = ticketsLoading || summaryLoading;
  const error = ticketsError || summaryError;

  const metrics = useMemo(() => {
    if (!summary) return fallbackMetrics;
    return {
      total: summary.total_tickets ?? 0,
      open: summary.open_tickets ?? 0,
      pending: summary.pending_tickets ?? 0,
      resolved: summary.resolved_tickets ?? 0,
      overdue: summary.overdue_tickets ?? 0,
      averageResolutionHours: summary.average_resolution_hours ?? null,
      priorities: ['URGENT', 'HIGH', 'MEDIUM', 'LOW'].map((priority) => ({
        priority,
        tickets: summary.by_priority?.[priority] ?? 0,
      })),
      departments: (summary.by_department || []).map((item) => ({
        department: item.department,
        tickets: item.count,
      })),
      trend: summary.trends || [],
    };
  }, [summary, fallbackMetrics]);

  const recent = useMemo(() => [...tickets]
    .sort((left, right) => new Date(right.updated_at || right.created_at) - new Date(left.updated_at || left.created_at))
    .slice(0, 6), [tickets]);
  const hasPriorityData = metrics.priorities.some((item) => item.tickets > 0);

  return (
    <>
      <PageHeading eyebrow="OPERATIONS OVERVIEW" title="A clear view of student support." description="Monitor ticket volume, turnaround, overdue SLA items, and department workload from live database records." action={<Link className="button button--primary" to="/admin/analytics">View analytics <ArrowRight size={16} /></Link>} />
      {error && (
        <Notice kind="error">
          {error}{' '}
          <button type="button" className="text-button" onClick={() => { refreshTickets(); loadSummary(); }}>
            Retry
          </button>
        </Notice>
      )}
      {!error && USE_MOCK_API && <Notice kind="info">Prototype mode: metrics are calculated from the demo tickets shared with the student portal.</Notice>}

      <div className="ops-stats-grid ops-stats-grid--admin">
        <StatCard label="Total tickets" value={loading ? '—' : metrics.total} note="Persisted support requests" icon={TicketCheck} tone="sage" />
        <StatCard label="Open tickets" value={loading ? '—' : metrics.open} note="Open or reopened" icon={Inbox} tone="sand" />
        <StatCard label="Pending" value={loading ? '—' : metrics.pending} note="Assigned, in progress, or awaiting reply" icon={Clock3} tone="blue" />
        <StatCard label="Resolved" value={loading ? '—' : metrics.resolved} note="Resolved or closed requests" icon={CheckCircle2} tone="rose" />
        {!USE_MOCK_API && (
          <StatCard label="Overdue SLA" value={loading ? '—' : (metrics.overdue ?? 0)} note="Past configurable demo SLA target" icon={AlertTriangle} tone="rose" />
        )}
      </div>

      <div className="ops-admin-charts">
        <ChartCard title="Ticket trend" description="Requests submitted in the last six months." className="ops-admin-charts__wide">
          {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading analytics...</div> : (
            <div className="ops-chart-area">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics.trend} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="#e9ede5" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: '#82908b', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#82908b', fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="tickets" name="Tickets" stroke="#36796a" strokeWidth={3} dot={{ r: 4, fill: '#36796a', strokeWidth: 0 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Priority distribution" description="Current ticket priority mix.">
          {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading...</div> : hasPriorityData ? (
            <div className="ops-chart-area ops-chart-area--donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={metrics.priorities.filter((item) => item.tickets)} dataKey="tickets" nameKey="priority" innerRadius={56} outerRadius={88} paddingAngle={3}>
                    {metrics.priorities.filter((item) => item.tickets).map((entry) => <Cell key={entry.priority} fill={PRIORITY_COLORS[['URGENT', 'HIGH', 'MEDIUM', 'LOW'].indexOf(entry.priority)]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="ops-chart-legend">{metrics.priorities.map((item, index) => <span key={item.priority}><i style={{ backgroundColor: PRIORITY_COLORS[index] }} />{item.priority} <strong>{item.tickets}</strong></span>)}</div>
            </div>
          ) : <div className="ops-chart-empty"><BarChart3 size={20} /><span>No priority data yet.</span></div>}
        </ChartCard>

        <ChartCard title="Department workload" description="Requests by routed department." className="ops-admin-charts__wide">
          {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading...</div> : metrics.departments.length ? (
            <div className="ops-chart-area ops-chart-area--bar">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.departments} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 8 }}>
                  <CartesianGrid stroke="#e9ede5" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#82908b', fontSize: 11 }} />
                  <YAxis type="category" dataKey="department" width={140} tickLine={false} axisLine={false} tick={{ fill: '#64736d', fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="tickets" name="Tickets" fill="#6f9b8a" radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="ops-chart-empty"><BarChart3 size={20} /><span>Department workload appears when tickets are available.</span></div>}
        </ChartCard>

        <section className="ops-resolution-card">
          <span className="ops-resolution-card__icon"><Clock3 size={20} /></span>
          <p className="eyebrow">AVERAGE RESOLUTION TIME</p>
          <strong>{loading ? '—' : formatResolutionTime(metrics.averageResolutionHours)}</strong>
          <p>Calculated from database created and resolved timestamps (unavailable until tickets are resolved).</p>
        </section>
      </div>

      <ChartCard title="Recent ticket activity" description="Latest requests and status updates.">
        {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading requests...</div> : (
          <TicketTable tickets={recent} detailsBase="/admin/tickets" showAssignee emptyTitle="No tickets to display yet." emptyMessage="New student requests will appear in the operations overview." />
        )}
      </ChartCard>
    </>
  );
}
