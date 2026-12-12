const RESOLVED = new Set(['RESOLVED', 'CLOSED']);
const OPEN = new Set(['OPEN', 'REOPENED']);
const PENDING = new Set(['ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_STUDENT']);
const PRIORITIES = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

export function getTicketMetrics(tickets, now = new Date()) {
  const resolved = tickets.filter((ticket) => RESOLVED.has(String(ticket.status).toUpperCase()));
  const durations = resolved
    .map((ticket) => {
      const created = new Date(ticket.created_at).getTime();
      const completed = new Date(ticket.resolved_at || ticket.updated_at || ticket.created_at).getTime();
      return Number.isFinite(created) && Number.isFinite(completed) && completed >= created
        ? (completed - created) / (1000 * 60 * 60)
        : null;
    })
    .filter((hours) => hours !== null);
  const departmentMap = new Map();
  const priorityMap = new Map(PRIORITIES.map((priority) => [priority, 0]));
  tickets.forEach((ticket) => {
    const department = ticket.department || ticket.department_key || 'Unassigned';
    departmentMap.set(department, (departmentMap.get(department) || 0) + 1);
    const priority = String(ticket.priority || 'MEDIUM').toUpperCase();
    priorityMap.set(priority, (priorityMap.get(priority) || 0) + 1);
  });

  const trend = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const year = date.getFullYear();
    const month = date.getMonth();
    trend.push({
      month: new Intl.DateTimeFormat('en', { month: 'short' }).format(date),
      tickets: tickets.filter((ticket) => {
        const created = new Date(ticket.created_at);
        return created.getFullYear() === year && created.getMonth() === month;
      }).length,
    });
  }

  return {
    total: tickets.length,
    open: tickets.filter((ticket) => OPEN.has(String(ticket.status).toUpperCase())).length,
    resolved: resolved.length,
    pending: tickets.filter((ticket) => PENDING.has(String(ticket.status).toUpperCase())).length,
    averageResolutionHours: durations.length
      ? durations.reduce((sum, hours) => sum + hours, 0) / durations.length
      : null,
    departments: [...departmentMap.entries()]
      .map(([department, count]) => ({ department, tickets: count }))
      .sort((left, right) => right.tickets - left.tickets),
    priorities: PRIORITIES.map((priority) => ({ priority, tickets: priorityMap.get(priority) })),
    trend,
  };
}

export function formatResolutionTime(hours) {
  if (hours === null) return '—';
  if (hours < 24) return `${hours.toFixed(1)} hrs`;
  return `${(hours / 24).toFixed(1)} days`;
}
