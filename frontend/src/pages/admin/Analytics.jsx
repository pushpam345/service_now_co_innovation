import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import ChartCard from '../../components/dashboard/ChartCard';
import { useAuth } from '../../context/AuthContext';
import useAdminTickets from '../../hooks/useAdminTickets';
import { fetchAnalyticsSummary, updateSlaPolicy } from '../../services/adminService';
import { USE_MOCK_API } from '../../services/config';
import { getTicketMetrics, formatResolutionTime } from '../../utils/analytics';

const PRIORITY_COLORS = ['#b86858', '#d2a74e', '#5b9182', '#8b9b92'];

export default function Analytics() {
  const { token } = useAuth();
  const { tickets, loading: ticketsLoading, error: ticketsError, refresh: refreshTickets } = useAdminTickets();
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(!USE_MOCK_API);
  const [summaryError, setSummaryError] = useState('');
  const [slaSaving, setSlaSaving] = useState('');
  const [slaMessage, setSlaMessage] = useState('');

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
        if (active) setSummaryError(err.message || 'Could not load analytics summary.');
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
      pending: summary.pending_tickets ?? 0,
      overdue: summary.overdue_tickets ?? 0,
      unassigned: summary.unassigned_tickets ?? 0,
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
      recurring: summary.recurring_categories || [],
      feedback: summary.feedback_summary || { count: 0, average_rating: null },
      slaPolicies: summary.sla_policies || [],
      slaNotice: summary.sla_notice || '',
    };
  }, [summary, fallbackMetrics]);

  const priorities = metrics.priorities.filter((item) => item.tickets);

  const handleSaveSla = async (policy) => {
    setSlaMessage('');
    setSlaSaving(policy.priority);
    try {
      await updateSlaPolicy(
        policy.priority,
        { response_hours: Number(policy.response_hours), resolution_hours: Number(policy.resolution_hours) },
        token,
      );
      setSlaMessage(`Updated ${policy.priority} SLA target.`);
      await loadSummary();
    } catch (err) {
      setSummaryError(err.message || 'Could not update SLA policy.');
    } finally {
      setSlaSaving('');
    }
  };

  return (
    <>
      <PageHeading eyebrow="SERVICE ANALYTICS" title="Patterns that help teams respond." description="Explore demand, workload, priority mix, SLA status, and resolution speed derived from persisted database records." />
      {error && (
        <Notice kind="error">
          {error}{' '}
          <button type="button" className="text-button" onClick={() => { refreshTickets(); loadSummary(); }}>
            Retry
          </button>
        </Notice>
      )}
      {slaMessage && <Notice kind="success">{slaMessage}</Notice>}

      <div className="ops-analytics-summary">
        <div><span>Total tickets</span><strong>{loading ? '—' : metrics.total}</strong></div>
        <div><span>Unresolved</span><strong>{loading ? '—' : metrics.pending}</strong></div>
        <div><span>Average resolution</span><strong>{loading ? '—' : formatResolutionTime(metrics.averageResolutionHours)}</strong></div>
        {!USE_MOCK_API && (
          <>
            <div><span>Overdue SLA</span><strong>{loading ? '—' : (metrics.overdue ?? 0)}</strong></div>
            <div><span>Student rating</span><strong>{loading ? '—' : (metrics.feedback?.average_rating ? `${metrics.feedback.average_rating} / 5 (${metrics.feedback.count})` : '—')}</strong></div>
          </>
        )}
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

      {!USE_MOCK_API && metrics.slaPolicies?.length > 0 && (
        <section className="ops-panel" style={{ marginTop: '1.5rem' }}>
          <div className="ops-panel__heading">
            <div>
              <p className="eyebrow">SLA TARGETS</p>
              <h2>Configurable response and resolution targets</h2>
              <p style={{ fontSize: '0.9rem', color: '#64736d' }}>{metrics.slaNotice}</p>
            </div>
          </div>
          <div className="ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>Priority</th>
                  <th>Response target (hours)</th>
                  <th>Resolution target (hours)</th>
                  <th>Policy source</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {metrics.slaPolicies.map((policy) => (
                  <tr key={policy.priority}>
                    <td><strong>{policy.priority}</strong></td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        max={720}
                        className="text-input"
                        style={{ width: '96px' }}
                        value={policy.response_hours}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSummary((prev) => ({
                            ...prev,
                            sla_policies: prev.sla_policies.map((p) => (
                              p.priority === policy.priority ? { ...p, response_hours: val } : p
                            )),
                          }));
                        }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        max={2160}
                        className="text-input"
                        style={{ width: '96px' }}
                        value={policy.resolution_hours}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSummary((prev) => ({
                            ...prev,
                            sla_policies: prev.sla_policies.map((p) => (
                              p.priority === policy.priority ? { ...p, resolution_hours: val } : p
                            )),
                          }));
                        }}
                      />
                    </td>
                    <td>{policy.policy_source}</td>
                    <td>
                      <button
                        type="button"
                        className="button button--outline button--small"
                        disabled={slaSaving === policy.priority}
                        onClick={() => handleSaveSla(policy)}
                      >
                        {slaSaving === policy.priority ? 'Saving...' : 'Save'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
