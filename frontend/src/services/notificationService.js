import { apiRequest } from './apiClient';
import { USE_MOCK_API } from './config';
import { readStorage, writeStorage } from './storage';

const NOTIFICATIONS_KEY = 'unicare_student_notifications_v1';

function notificationsKeyFor(userId) {
  return userId ? `${NOTIFICATIONS_KEY}:${userId}` : NOTIFICATIONS_KEY;
}

function seedNotifications() {
  const now = Date.now();
  return [
    { id: 'notification-1', title: 'A team is reviewing your concern', body: 'Your scholarship request has moved to In progress.', ticket_id: 'UNI-2026-0248', created_at: new Date(now - 1000 * 60 * 60 * 4).toISOString(), read: false, type: 'update' },
    { id: 'notification-2', title: 'A response is needed from you', body: 'Academic Support has requested more information about your exam registration.', ticket_id: 'UNI-2026-0231', created_at: new Date(now - 1000 * 60 * 60 * 30).toISOString(), read: false, type: 'request' },
    { id: 'notification-3', title: 'Your request was resolved', body: 'Your student profile correction has been completed.', ticket_id: 'UNI-2026-0198', created_at: new Date(now - 1000 * 60 * 60 * 24 * 8).toISOString(), read: true, type: 'resolved' },
  ];
}

export function getInitialNotifications(userId) {
  if (!USE_MOCK_API) return [];
  const saved = readStorage(notificationsKeyFor(userId), null);
  if (Array.isArray(saved)) return saved;
  const initial = userId === 'student-demo-001' ? seedNotifications() : [];
  writeStorage(notificationsKeyFor(userId), initial);
  return initial;
}

export function persistNotifications(notifications, userId) {
  if (!USE_MOCK_API) return;
  writeStorage(notificationsKeyFor(userId), notifications);
}

export function makeTicketNotifications(tickets) {
  const now = new Date().toISOString();
  return tickets.map((ticket) => ({
    id: `notification-${ticket.id}`,
    title: 'Your concern has been submitted',
    body: `${ticket.ticket_id} is now open and ready to be reviewed.`,
    ticket_id: ticket.ticket_id,
    created_at: now,
    read: false,
    type: 'created',
  }));
}

export function addTicketUpdateNotification(userId, ticket, update) {
  if (!USE_MOCK_API) return;
  const notifications = getInitialNotifications(userId);
  const notification = {
    id: `notification-${update.id}`,
    title: update.title,
    body: update.message,
    ticket_id: ticket.ticket_id,
    created_at: update.created_at,
    read: false,
    type: update.kind || 'update',
  };
  writeStorage(notificationsKeyFor(userId), [notification, ...notifications]);
  window.dispatchEvent(new CustomEvent('unicare:notifications-updated', { detail: { userId } }));
}

export async function fetchMyNotifications(token, userId) {
  if (USE_MOCK_API) {
    return getInitialNotifications(userId);
  }
  const response = await apiRequest('/api/notifications/my', { token });
  return Array.isArray(response) ? response : response.notifications || [];
}

export async function markNotificationReadApi(notificationId, token) {
  if (USE_MOCK_API) return { id: notificationId, read: true };
  return apiRequest(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'PATCH',
    token,
  });
}

export async function markAllNotificationsReadApi(token) {
  if (USE_MOCK_API) return { unread_count: 0 };
  return apiRequest('/api/notifications/read-all', {
    method: 'PATCH',
    token,
  });
}
