import { API_BASE_URL } from './config';
import { readStorage, removeStorage } from './storage';

const SESSION_KEY = 'unicare_session_v1';

export class ApiError extends Error {
  constructor(message, { status = 0, payload = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export async function apiRequest(
  path,
  { method = 'GET', body, token, signal, skipAuthRedirect = false } = {},
) {
  const effectiveToken = token ?? readStorage(SESSION_KEY, null)?.token ?? null;
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (networkError) {
    if (networkError?.name === 'AbortError') throw networkError;
    throw new ApiError(
      'Cannot reach the CampusFlow server. Check your connection and ensure the backend is running.',
      { status: 0 },
    );
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const detail = payload?.detail || payload?.message;
    const detailText = typeof detail === 'string'
      ? detail
      : Array.isArray(detail)
        ? detail.map((item) => item?.msg || JSON.stringify(item)).join('; ')
        : null;

    if (response.status === 401 && !skipAuthRedirect) {
      removeStorage(SESSION_KEY);
      window.dispatchEvent(new CustomEvent('unicare:session-expired', {
        detail: { message: detailText || 'Your session has expired. Please sign in again.' },
      }));
      throw new ApiError(detailText || 'Your session has expired. Please sign in again.', {
        status: 401,
        payload,
      });
    }

    if (response.status === 403) {
      throw new ApiError(
        detailText || 'You do not have permission to perform this action.',
        { status: 403, payload },
      );
    }

    if (response.status >= 500) {
      throw new ApiError(
        detailText || `The server encountered an error (${response.status}). Please try again.`,
        { status: response.status, payload },
      );
    }

    throw new ApiError(
      detailText || `Request failed (${response.status}).`,
      { status: response.status, payload },
    );
  }

  return payload;
}
