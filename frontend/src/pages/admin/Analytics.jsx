import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import ChartCard from '../../components/dashboard/ChartCard';
import useAdminTickets from '../../hooks/useAdminTickets';
import { getTicketMetrics, formatResolutionTime } from '../../utils/analytics';

const PRIORITY_COLORS = ['#b86858', '#d2a74e', '#5b9182', '#8b9b92'];

export default function Analytics() {
  const { tickets, loading, error } = useAdminTickets();
  const metrics = useMemo(() => getTicketMetrics(tickets), [tickets]);
  const priorities = metrics.priorities.filter((item) => item.tickets);

  return (
    <>
      <PageHeading eyebrow="SERVICE ANALYTICS" title="Patterns that help teams respond." description="Explore demand, workload, priority mix, and resolution speed using the ticket data available to your administrator account." />
      {error && <Notice kind="error">{error}</Notice>}
      {!error && <Notice kind="info">Charts are derived from ticket records returned for this administrator session; no sample metrics are substituted.</Notice>}
      <div className="ops-analytics-summary">
        <div><span>Total tickets</span><strong>{loading ? '—' : metrics.total}</strong></div>
        <div><span>Unresolved</span><strong>{loading ? '—' : metrics.pending}</strong></div>
        <div><span>Average resolution</span><strong>{loading ? '—' : formatResolutionTime(metrics.averageResolutionHours)}</strong></div>
      </div>
      <div className="ops-admin-charts ops-admin-charts--analytics">
        <ChartCard title="Submission trend" description="Ticket creation date, grouped by month." className="ops-admin-charts__wide">
          {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading trend...</div> : (
            <div className="ops-chart-area">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics.trend} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="#e9ede5" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: '#82908b', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#82908b', fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="tickets" name="Tickets submitted" stroke="#36796a" strokeWidth={3} dot={{ r: 4, fill: '#36796a', strokeWidth: 0 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
        <ChartCard title="Priority mix" description="Distribution across open and completed requests.">
          {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading priorities...</div> : priorities.length ? (
            <div className="ops-chart-area ops-chart-area--donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart><Pie data={priorities} dataKey="tickets" nameKey="priority" innerRadius={54} outerRadius={84} paddingAngle={3}>{priorities.map((item) => <Cell key={item.priority} fill={PRIORITY_COLORS[['URGENT', 'HIGH', 'MEDIUM', 'LOW'].indexOf(item.priority)] || '#8b9b92'} />)}</Pie><Tooltip /></PieChart>
              </ResponsiveContainer>
              <div className="ops-chart-legend">{metrics.priorities.map((item, index) => <span key={item.priority}><i style={{ backgroundColor: PRIORITY_COLORS[index] }} />{item.priority} <strong>{item.tickets}</strong></span>)}</div>
            </div>
          ) : <div className="ops-chart-empty"><span>Priority breakdown appears when tickets are available.</span></div>}
        </ChartCard>
        <ChartCard title="Department workload" description="Ticket count grouped by department." className="ops-admin-charts__wide">
          {loading ? <div className="ops-loading"><span className="button-spinner" /> Loading workload...</div> : metrics.departments.length ? (
            <div className="ops-chart-area ops-chart-area--bar">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.departments} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 8 }}>
                  <CartesianGrid stroke="#e9ede5" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#82908b', fontSize: 11 }} />
                  <YAxis type="category" dataKey="department" width={145} tickLine={false} axisLine={false} tick={{ fill: '#64736d', fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="tickets" name="Tickets" fill="#6f9b8a" radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="ops-chart-empty"><span>Department workload appears when tickets are available.</span></div>}
        </ChartCard>
      </div>
    </>
  );
}
