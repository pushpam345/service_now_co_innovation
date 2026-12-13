
import { apiRequest } from './apiClient';

export function sendCompanionMessage(message, sessionId = null) {
  return apiRequest('/api/companion/chat', {
    method: 'POST',
    body: {
      message,
      ...(sessionId ? { session_id: sessionId } : {}),
    },
  });
}

export function deleteCompanionSession(sessionId) {
  return apiRequest(`/api/companion/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}
