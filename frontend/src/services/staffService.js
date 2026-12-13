import { apiRequest } from './apiClient';
import { USE_MOCK_API } from './config';
import { addTicketUpdateNotification } from './notificationService';
import { getAllDemoTickets, saveDemoTicket } from './ticketService';

function ticketsFromResponse(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.tickets)) return response.tickets;
  return [];
}

function assignedStaffName(ticket) {
  if (typeof ticket.assigned_staff === 'string') return ticket.assigned_staff;
  return ticket.assigned_staff?.name || ticket.assignee?.name || '';
}

function isAssignedTo(ticket, user) {
  const assigneeId = ticket.assigned_staff_id || ticket.assignee?.id || ticket.assigned_staff?.id;
  if (assigneeId && user?.id) return String(assigneeId) === String(user.id);
  return assignedStaffName(ticket).toLowerCase() === String(user?.name || '').toLowerCase();
}

function isInDepartment(ticket, user) {
  if (String(user?.role).toUpperCase() === 'ADMIN') return true;
  const staffDepartmentKey = user?.department_key;
  if (!staffDepartmentKey) return false;
  if (ticket.department_key) return ticket.department_key === staffDepartmentKey;
  return String(ticket.department || '').toLowerCase() === String(user.department || '').toLowerCase();
}

export async function fetchStaffTickets(user, token) {
  const tickets = USE_MOCK_API
    ? getAllDemoTickets()
    : ticketsFromResponse(await apiRequest('/api/tickets', { token }));
  const departmentTickets = tickets.filter((ticket) => isInDepartment(ticket, user));
  const assigned = departmentTickets.filter((ticket) => isAssignedTo(ticket, user));
  const queue = departmentTickets.filter((ticket) => !ticket.assigned_staff
    && !ticket.assigned_staff_id && !ticket.assignee && !ticket.assignee_id);
  return { tickets: departmentTickets, assigned, queue };
}

export async function fetchStaffTicket(ticketId, user, token) {
  const ticket = USE_MOCK_API
    ? getAllDemoTickets().find((item) => item.id === ticketId || item.ticket_id === ticketId)
    : await apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}`, { token });

  if (!ticket) return null;
  if (String(user?.role).toUpperCase() === 'ADMIN') return ticket;
  if (!isInDepartment(ticket, user)) return null;
  return ticket;
}

export async function fetchDepartmentStaffWorkload(departmentKey, token) {
  if (USE_MOCK_API) return [];
  const query = departmentKey ? `?department_key=${encodeURIComponent(departmentKey)}` : '';
  const response = await apiRequest(`/api/staff/workload${query}`, { token });
  return response?.staff || [];
}

export async function assignStaffTicket(
  ticketId,
  { staffId = null, unassign = false, reason = '', allowCrossDepartment = false, user } = {},
  token,
) {
  if (USE_MOCK_API) {
    return unassign ? null : assignDemoTicket(ticketId, user);
  }
  return apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}/assign`, {
    method: 'PATCH',
    token,
    body: {
      staff_id: staffId,
      unassign,
      reason,
      allow_cross_department: allowCrossDepartment,
    },
  });
}

export async function saveStaffTicketUpdate(
  ticketId,
  { message, kind = 'update', status, isInternal = false, user },
  token,
) {
  if (USE_MOCK_API) {
    return addDemoTicketUpdate(ticketId, { message, kind, status, user });
  }
  return apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}/updates`, {
    method: 'POST',
    token,
    body: {
      message: message.trim(),
      kind,
      ...(status ? { status } : {}),
      is_internal: Boolean(isInternal),
    },
  });
}

export async function updateTicketReviewMetadata(
  ticketId,
  { priority, category, departmentKey, reason = '' },
  token,
) {
  if (USE_MOCK_API) {
    throw new Error('Metadata review requires live backend mode.');
  }
  return apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: 'PATCH',
    token,
    body: {
      ...(priority ? { priority } : {}),
      ...(category ? { category } : {}),
      ...(departmentKey ? { department_key: departmentKey } : {}),
      reason,
    },
  });
}

export function assignDemoTicket(ticketId, user) {
  const now = new Date().toISOString();
  const update = {
    id: `staff-${Date.now()}`,
    title: 'Request assigned',
    message: `This request is now being handled by ${user.name}.`,
    actor: user.name,
    created_at: now,
    kind: 'assigned',
  };
  const result = saveDemoTicket(ticketId, (ticket) => ({
    ...ticket,
    assigned_staff: user.name,
    assigned_staff_id: user.id,
    status: ticket.status === 'OPEN' ? 'ASSIGNED' : ticket.status,
    updated_at: now,
    updates: [...(ticket.updates || []), update],
  }));
  if (result.studentId) addTicketUpdateNotification(result.studentId, result.ticket, update);
  return result.ticket;
}

export function addDemoTicketUpdate(ticketId, { message, kind = 'update', status, user }) {
  const trimmedMessage = message.trim();
  if (!trimmedMessage) throw new Error('Add a message before saving this update.');
  const now = new Date().toISOString();
  const update = {
    id: `staff-${Date.now()}`,
    title: kind === 'request' ? 'More information requested'
      : kind === 'resolved' ? 'Request resolved'
        : 'Support team update',
    message: trimmedMessage,
    actor: user.name,
    created_at: now,
    kind,
  };
  const result = saveDemoTicket(ticketId, (ticket) => ({
    ...ticket,
    ...(status ? { status } : {}),
    ...(kind === 'resolved' ? { resolution: trimmedMessage } : {}),
    updated_at: now,
    updates: [...(ticket.updates || []), update],
  }));
  if (result.studentId) addTicketUpdateNotification(result.studentId, result.ticket, update);
  return result.ticket;
}
