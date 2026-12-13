import { apiRequest } from './apiClient';
import { USE_MOCK_API } from './config';
import { readStorage } from './storage';
import { getAllDemoTickets } from './ticketService';

const DEMO_USERS_KEY = 'unicare_demo_users_v1';

export const DEMO_DEPARTMENTS = [
  { key: 'academic_affairs', name: 'Academic Affairs', category: 'Academic' },
  { key: 'finance', name: 'Finance Office', category: 'Financial' },
  { key: 'student_welfare', name: 'Student Welfare', category: 'Housing and peer support' },
  { key: 'student_wellbeing', name: 'Student Wellbeing', category: 'Wellbeing' },
  { key: 'health_services', name: 'Health Services', category: 'Physical health' },
  { key: 'accessibility_services', name: 'Accessibility Services', category: 'Accessibility' },
  { key: 'career_services', name: 'Career Services', category: 'Career' },
  { key: 'student_grievance_cell', name: 'Student Grievance Cell', category: 'Grievance' },
  { key: 'international_relations', name: 'International Relations', category: 'International student support' },
];

function ticketsFromResponse(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.tickets)) return response.tickets;
  return [];
}

export async function fetchAdminTickets(token) {
  if (USE_MOCK_API) return getAllDemoTickets();
  return ticketsFromResponse(await apiRequest('/api/tickets', { token }));
}

export async function fetchAdminUsers(token) {
  if (USE_MOCK_API) return fetchDemoUsers();
  const response = await apiRequest('/api/users', { token });
  return response?.users || [];
}

export async function createStaffUser(payload, token) {
  if (USE_MOCK_API) throw new Error('Staff registration requires live backend mode.');
  const response = await apiRequest('/api/users/staff', {
    method: 'POST',
    token,
    body: payload,
  });
  return response?.user || response;
}

export async function updateAdminUser(userId, payload, token) {
  if (USE_MOCK_API) throw new Error('User administration requires live backend mode.');
  const response = await apiRequest(`/api/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    token,
    body: payload,
  });
  return response?.user || response;
}

export async function fetchDepartments(token, includeInactive = false) {
  if (USE_MOCK_API) return getDemoDepartments();
  const query = includeInactive ? '?include_inactive=true' : '';
  const response = await apiRequest(`/api/departments${query}`, { token });
  return response?.departments || [];
}

export async function createDepartment(payload, token) {
  if (USE_MOCK_API) throw new Error('Department creation requires live backend mode.');
  return apiRequest('/api/departments', {
    method: 'POST',
    token,
    body: payload,
  });
}

export async function updateDepartment(departmentId, payload, token) {
  if (USE_MOCK_API) throw new Error('Department updates require live backend mode.');
  return apiRequest(`/api/departments/${encodeURIComponent(departmentId)}`, {
    method: 'PATCH',
    token,
    body: payload,
  });
}

export async function fetchAnalyticsSummary(token) {
  if (USE_MOCK_API) return null;
  return apiRequest('/api/analytics/summary', { token });
}

export async function updateSlaPolicy(priority, { response_hours, resolution_hours }, token) {
  if (USE_MOCK_API) throw new Error('SLA configuration requires live backend mode.');
  return apiRequest(`/api/analytics/sla-policies/${encodeURIComponent(priority)}`, {
    method: 'PATCH',
    token,
    body: { response_hours, resolution_hours },
  });
}

export function fetchDemoUsers() {
  const users = readStorage(DEMO_USERS_KEY, []);
  return (Array.isArray(users) ? users : [])
    .map((storedUser) => {
      const user = { ...storedUser };
      delete user.password;
      return user;
    })
    .sort((left, right) => String(left.role).localeCompare(String(right.role)));
}

export function getDemoDepartments() {
  const tickets = getAllDemoTickets();
  return DEMO_DEPARTMENTS.map((department) => ({
    ...department,
    is_active: true,
    openTickets: tickets.filter((ticket) => ticket.department_key === department.key
      && !['RESOLVED', 'CLOSED'].includes(ticket.status)).length,
  }));
}
