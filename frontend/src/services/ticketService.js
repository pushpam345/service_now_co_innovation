import { USE_MOCK_API } from './config';
import { apiRequest } from './apiClient';
import { readStorage, writeStorage } from './storage';

const TICKETS_KEY = 'unicare_student_tickets_v1';

function ticketsKeyFor(userId) {
  return userId ? `${TICKETS_KEY}:${userId}` : TICKETS_KEY;
}

function daysAgo(days, hour = 10) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 20, 0, 0);
  return date.toISOString();
}

function seedTickets() {
  return [
    {
      id: 'ticket-demo-248', ticket_id: 'UNI-2026-0248', title: 'Scholarship credit not reflected',
      summary: 'The semester scholarship amount has not appeared in the student account.',
      description: 'My scholarship amount for this semester has not been credited yet. I would appreciate an update on the expected process.',
      category: 'Financial', subcategory: 'scholarship_delay', priority: 'HIGH', status: 'IN_PROGRESS',
      department: 'Finance Office', department_key: 'finance', assigned_staff: 'Finance Support Desk',
      created_at: daysAgo(4, 11), updated_at: daysAgo(1, 14),
      updates: [
        { id: 'u248-1', title: 'Concern submitted', message: 'Your concern was received and recorded.', actor: 'You', created_at: daysAgo(4, 11), kind: 'created' },
        { id: 'u248-2', title: 'Assigned to Finance Office', message: 'Your request has been routed to the Finance Office.', actor: 'CampusFlow routing', created_at: daysAgo(3, 9), kind: 'assigned' },
        { id: 'u248-3', title: 'Review in progress', message: 'The team is checking the scholarship disbursement record.', actor: 'Finance Support Desk', created_at: daysAgo(1, 14), kind: 'update' },
      ],
    },
    {
      id: 'ticket-demo-231', ticket_id: 'UNI-2026-0231', title: 'Unable to access exam registration',
      summary: 'The examination registration page is not allowing the student to proceed.',
      description: 'I am unable to complete my examination registration because the portal keeps showing a blocked status.',
      category: 'Academic', subcategory: 'exam_registration', priority: 'HIGH', status: 'WAITING_FOR_STUDENT',
      department: 'Academic Affairs', department_key: 'academic_affairs', assigned_staff: 'Academic Support Desk',
      created_at: daysAgo(7, 13), updated_at: daysAgo(2, 16),
      updates: [
        { id: 'u231-1', title: 'Concern submitted', message: 'Your concern was received and recorded.', actor: 'You', created_at: daysAgo(7, 13), kind: 'created' },
        { id: 'u231-2', title: 'More information requested', message: 'Please share a screenshot or the exact message shown on the registration page.', actor: 'Academic Support Desk', created_at: daysAgo(2, 16), kind: 'request' },
      ],
    },
    {
      id: 'ticket-demo-198', ticket_id: 'UNI-2026-0198', title: 'Update student profile details',
      summary: 'A correction to the student profile information was requested.',
      description: 'I noticed an incorrect detail in my student profile and requested a correction.',
      category: 'General', subcategory: 'profile_correction', priority: 'LOW', status: 'RESOLVED',
      department: 'Student Support', department_key: 'student_support', assigned_staff: 'Student Services',
      created_at: daysAgo(16, 10), updated_at: daysAgo(9, 12),
      updates: [
        { id: 'u198-1', title: 'Concern submitted', message: 'Your concern was received and recorded.', actor: 'You', created_at: daysAgo(16, 10), kind: 'created' },
        { id: 'u198-2', title: 'Correction completed', message: 'The requested profile correction has been completed. Please review your profile.', actor: 'Student Services', created_at: daysAgo(9, 12), kind: 'resolved' },
      ],
      resolution: 'The profile detail was corrected. Please check your student profile and contact Student Support if anything still looks incorrect.',
    },
  ];
}

export function getInitialTickets(userId) {
  if (!USE_MOCK_API) return [];
  const saved = readStorage(ticketsKeyFor(userId), null);
  if (Array.isArray(saved)) return saved;
  // Only the supplied demo account is pre-populated. New demo students start
  // with their own empty request history, matching backend ownership rules.
  const initial = userId === 'student-demo-001' ? seedTickets() : [];
  writeStorage(ticketsKeyFor(userId), initial);
  return initial;
}

export function persistTickets(tickets, userId) {
  writeStorage(ticketsKeyFor(userId), tickets);
}

export function getAllDemoTickets() {
  getInitialTickets('student-demo-001');
  const prefix = `${TICKETS_KEY}:`;
  const ticketsById = new Map();
  const storage = window.localStorage;

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const tickets = readStorage(key, []);
    if (!Array.isArray(tickets)) continue;
    tickets.forEach((ticket) => ticketsById.set(ticket.id || ticket.ticket_id, ticket));
  }

  return [...ticketsById.values()];
}

export function saveDemoTicket(ticketId, update) {
  const prefix = `${TICKETS_KEY}:`;
  const storage = window.localStorage;

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const tickets = readStorage(key, []);
    if (!Array.isArray(tickets)) continue;
    const ticketIndex = tickets.findIndex((ticket) => ticket.id === ticketId || ticket.ticket_id === ticketId);
    if (ticketIndex < 0) continue;

    const updatedTicket = update(tickets[ticketIndex]);
    const nextTickets = [...tickets];
    nextTickets[ticketIndex] = updatedTicket;
    writeStorage(key, nextTickets);

    const studentId = key.startsWith(prefix) ? key.slice(prefix.length) : null;
    window.dispatchEvent(new CustomEvent('unicare:ticket-updated', { detail: { studentId } }));
    return { ticket: updatedTicket, studentId };
  }

  throw new Error('This request is no longer available. Refresh the list and try again.');
}

function readableCategory(value = 'general') {
  return value
    .split(/[_\s]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function departmentName(key = 'student_support') {
  const names = {
    finance: 'Finance Office', academic_affairs: 'Academic Affairs', student_welfare: 'Student Welfare',
    student_wellbeing: 'Student Wellbeing', health_services: 'Health Services', accessibility_services: 'Accessibility Services',
    career_services: 'Career Services', student_grievance_cell: 'Student Grievance Cell',
    international_relations: 'International Relations', student_support: 'Student Support',
  };
  return names[key] || readableCategory(key);
}

export async function createTicketsFromAnalysis(
  analysis,
  selectedConcerns,
  originalMessage,
  token,
  { submissionGroupId, idempotencyKey } = {},
) {
  if (!selectedConcerns.length) throw new Error('Select at least one concern to create a ticket.');

  if (!USE_MOCK_API) {
    const groupId = submissionGroupId || `grp-${Date.now()}`;
    const response = await apiRequest('/api/tickets/batch', {
      method: 'POST',
      token,
      body: {
        submission_group_id: groupId,
        idempotency_key: idempotencyKey || undefined,
        concerns: selectedConcerns.map((concern) => ({
          title: `${readableCategory(concern.category)} support request`,
          description: originalMessage,
          category: concern.category,
          subcategory: concern.subcategory || null,
          priority: concern.priority_recommendation || 'MEDIUM',
          department_key: concern.recommended_department_key || 'student_support',
          submission_group_id: groupId,
          requires_human_review: Boolean(concern.requires_human_review),
          ai_prediction: {
            ...concern,
            analysis_mode: analysis.analysis_mode || 'llm',
          },
          ai_summary: analysis.summary,
        })),
      },
    });
    return response.tickets || response.items || [];
  }

  const now = new Date().toISOString();
  const groupId = submissionGroupId || `submission-${Date.now()}`;
  return selectedConcerns.map((concern, index) => {
    const displayCategory = readableCategory(concern.category);
    const number = String(Math.floor(250 + Math.random() * 700)).padStart(3, '0');
    const ticketId = `UNI-${new Date().getFullYear()}-${number}`;
    return {
      id: `${groupId}-${index}`,
      ticket_id: ticketId,
      submission_group_id: groupId,
      title: `${displayCategory} support request`,
      summary: analysis.summary,
      description: originalMessage,
      category: displayCategory,
      subcategory: concern.subcategory,
      priority: concern.priority_recommendation || 'MEDIUM',
      status: 'OPEN',
      department: departmentName(concern.recommended_department_key),
      department_key: concern.recommended_department_key,
      assigned_staff: null,
      created_at: now,
      updated_at: now,
      ai_prediction: concern,
      updates: [
        { id: `${groupId}-${index}-created`, title: 'Concern submitted', message: 'Your concern has been confirmed and added to the student support queue.', actor: 'You', created_at: now, kind: 'created' },
      ],
    };
  });
}

export async function fetchMyTickets(token, userId) {
  if (USE_MOCK_API) return getInitialTickets(userId);
  const response = await apiRequest('/api/tickets/my', { token });
  return Array.isArray(response) ? response : response.items || response.tickets || [];
}

export async function fetchTicketById(ticketId, token) {
  if (USE_MOCK_API) return getInitialTickets().find((ticket) => ticket.id === ticketId || ticket.ticket_id === ticketId) || null;
  return apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}`, { token });
}

export async function addStudentTicketUpdate(ticketId, { message, kind = 'response', status, userName }, token) {
  if (USE_MOCK_API) {
    const now = new Date().toISOString();
    const result = saveDemoTicket(ticketId, (ticket) => {
      const nextStatus = status || (ticket.status === 'WAITING_FOR_STUDENT' ? 'IN_PROGRESS' : ticket.status);
      return {
        ...ticket,
        status: nextStatus,
        updated_at: now,
        updates: [
          ...(ticket.updates || []),
          {
            id: `student-${Date.now()}`,
            title: kind === 'reopen' ? 'Request reopened' : kind === 'close' ? 'Request closed' : 'Student response added',
            message: message.trim(),
            actor: userName || 'You',
            created_at: now,
            kind,
          },
        ],
      };
    });
    return result.ticket;
  }

  return apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}/updates`, {
    method: 'POST',
    token,
    body: {
      message: message.trim(),
      kind,
      ...(status ? { status } : {}),
    },
  });
}

export async function submitTicketFeedback(ticketId, { rating, comment = '' }, token) {
  if (USE_MOCK_API) {
    const now = new Date().toISOString();
    const fb = { id: `fb-${Date.now()}`, ticket_id: ticketId, rating, comment: comment.trim(), created_at: now };
    saveDemoTicket(ticketId, (ticket) => ({ ...ticket, feedback: fb }));
    return fb;
  }

  return apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}/feedback`, {
    method: 'POST',
    token,
    body: { rating, comment: comment.trim() },
  });
}
