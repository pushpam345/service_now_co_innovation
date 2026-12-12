import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { analyzeConcern } from '../services/aiService';
import { USE_MOCK_API } from '../services/config';
import {
  addStudentTicketUpdate,
  createTicketsFromAnalysis,
  fetchMyTickets,
  getInitialTickets,
  persistTickets,
  submitTicketFeedback,
} from '../services/ticketService';
import {
  fetchMyNotifications,
  getInitialNotifications,
  makeTicketNotifications,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  persistNotifications,
} from '../services/notificationService';
import { readStorage, writeStorage } from '../services/storage';
import { normalizeRole } from '../utils/roles';
import { useAuth } from './AuthContext';

const AppDataContext = createContext(null);
const PENDING_KEY = 'unicare_pending_analysis_v1';

function pendingKeyFor(userId) {
  return userId ? `${PENDING_KEY}:${userId}` : PENDING_KEY;
}

export function AppDataProvider({ children }) {
  const { token, user } = useAuth();
  const userId = user?.id;
  const userRole = normalizeRole(user?.role);
  const isStudent = userRole === 'STUDENT';

  const [tickets, setTickets] = useState(() => (USE_MOCK_API ? getInitialTickets(userId) : []));
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsError, setTicketsError] = useState('');
  const [ticketsNonce, setTicketsNonce] = useState(0);

  const [notifications, setNotifications] = useState(() => (USE_MOCK_API ? getInitialNotifications(userId) : []));
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [notificationsNonce, setNotificationsNonce] = useState(0);

  const [pendingByUser, setPendingByUser] = useState({});

  const pendingAnalysis = useMemo(() => {
    const key = pendingKeyFor(userId);
    if (Object.prototype.hasOwnProperty.call(pendingByUser, key)) {
      return pendingByUser[key];
    }
    return readStorage(key, null);
  }, [pendingByUser, userId]);

  const setPendingAnalysis = useCallback((nextValue) => {
    const key = pendingKeyFor(userId);
    writeStorage(key, nextValue);
    setPendingByUser((prev) => ({ ...prev, [key]: nextValue }));
  }, [userId]);

  useEffect(() => {
    if (USE_MOCK_API && userId) persistTickets(tickets, userId);
  }, [tickets, userId]);

  useEffect(() => {
    if (USE_MOCK_API && userId) persistNotifications(notifications, userId);
  }, [notifications, userId]);

  useEffect(() => {
    if (!USE_MOCK_API || !userId) return undefined;
    const refreshMockTickets = () => setTickets(getInitialTickets(userId));
    const refreshMockNotifications = () => setNotifications(getInitialNotifications(userId));
    window.addEventListener('unicare:ticket-updated', refreshMockTickets);
    window.addEventListener('unicare:notifications-updated', refreshMockNotifications);
    window.addEventListener('storage', refreshMockTickets);
    window.addEventListener('storage', refreshMockNotifications);
    return () => {
      window.removeEventListener('unicare:ticket-updated', refreshMockTickets);
      window.removeEventListener('unicare:notifications-updated', refreshMockNotifications);
      window.removeEventListener('storage', refreshMockTickets);
      window.removeEventListener('storage', refreshMockNotifications);
    };
  }, [userId]);

  const refreshTickets = useCallback(async () => {
    if (!token || !userId) return [];
    if (USE_MOCK_API) {
      const mockItems = getInitialTickets(userId);
      setTickets(mockItems);
      return mockItems;
    }
    if (!isStudent) return [];
    setTicketsLoading(true);
    try {
      const items = await fetchMyTickets(token, userId);
      setTickets(items);
      setTicketsError('');
      return items;
    } catch (error) {
      setTicketsError(error.message || 'Could not load your requests.');
      return [];
    } finally {
      setTicketsLoading(false);
    }
  }, [token, userId, isStudent]);

  const refreshNotifications = useCallback(async () => {
    if (!token || !userId) return [];
    if (USE_MOCK_API) {
      const mockNotifs = getInitialNotifications(userId);
      setNotifications(mockNotifs);
      return mockNotifs;
    }
    setNotificationsLoading(true);
    try {
      const items = await fetchMyNotifications(token, userId);
      setNotifications(items);
      setNotificationsError('');
      return items;
    } catch (error) {
      setNotificationsError(error.message || 'Could not load your notifications.');
      return [];
    } finally {
      setNotificationsLoading(false);
    }
  }, [token, userId]);

  useEffect(() => {
    if (USE_MOCK_API || !token || !userId || !isStudent) return undefined;
    let active = true;
    fetchMyTickets(token, userId)
      .then((items) => {
        if (active) {
          setTickets(items);
          setTicketsError('');
        }
      })
      .catch((error) => {
        if (active) setTicketsError(error.message || 'Could not load your requests.');
      })
      .finally(() => {
        if (active) setTicketsLoading(false);
      });
    return () => { active = false; };
  }, [token, userId, isStudent, ticketsNonce]);

  useEffect(() => {
    if (USE_MOCK_API || !token || !userId) return undefined;
    let active = true;
    fetchMyNotifications(token, userId)
      .then((items) => {
        if (active) {
          setNotifications(items);
          setNotificationsError('');
        }
      })
      .catch((error) => {
        if (active) setNotificationsError(error.message || 'Could not load your notifications.');
      })
      .finally(() => {
        if (active) setNotificationsLoading(false);
      });
    return () => { active = false; };
  }, [token, userId, notificationsNonce]);

  const triggerTicketRefresh = useCallback(() => {
    if (USE_MOCK_API) {
      refreshTickets();
      return;
    }
    setTicketsLoading(true);
    setTicketsNonce((n) => n + 1);
  }, [refreshTickets]);

  const triggerNotificationRefresh = useCallback(() => {
    if (USE_MOCK_API) {
      refreshNotifications();
      return;
    }
    setNotificationsLoading(true);
    setNotificationsNonce((n) => n + 1);
  }, [refreshNotifications]);

  const runAnalysis = useCallback(async (message) => {
    const result = await analyzeConcern(message, token);
    const pending = {
      id: `analysis-${Date.now()}`,
      submissionGroupId: `grp-${Date.now()}`,
      originalMessage: message,
      createdAt: new Date().toISOString(),
      result,
    };
    setPendingAnalysis(pending);
    return pending;
  }, [token, setPendingAnalysis]);

  const confirmTickets = useCallback(async (selectedConcernIds, clarification = '') => {
    if (!pendingAnalysis) throw new Error('There is no analysis ready to confirm.');
    const selected = pendingAnalysis.result.concerns.filter((concern) => selectedConcernIds.includes(concern.id));
    const originalMessage = clarification.trim()
      ? `${pendingAnalysis.originalMessage}\n\nAdditional context from student: ${clarification.trim()}`
      : pendingAnalysis.originalMessage;
    const idempotencyKey = `${pendingAnalysis.id}:${[...selectedConcernIds].sort().join(',')}`;
    const created = await createTicketsFromAnalysis(
      pendingAnalysis.result,
      selected,
      originalMessage,
      token,
      {
        submissionGroupId: pendingAnalysis.submissionGroupId,
        idempotencyKey,
      },
    );
    setTickets((current) => {
      const seen = new Set(created.map((t) => t.id || t.ticket_id));
      return [...created, ...current.filter((t) => !seen.has(t.id || t.ticket_id))];
    });
    if (USE_MOCK_API) {
      setNotifications((current) => [...makeTicketNotifications(created), ...current]);
    } else {
      await refreshNotifications();
    }
    setPendingAnalysis(null);
    return created;
  }, [pendingAnalysis, token, refreshNotifications, setPendingAnalysis]);

  const replyToTicket = useCallback(async (ticketId, message, options = {}) => {
    const updated = await addStudentTicketUpdate(
      ticketId,
      {
        message,
        kind: options.kind || 'response',
        status: options.status,
        userName: user?.name,
      },
      token,
    );
    setTickets((current) => current.map((t) => (
      (t.id === updated.id || t.ticket_id === updated.ticket_id) ? updated : t
    )));
    if (!USE_MOCK_API) await refreshNotifications();
    return updated;
  }, [token, user?.name, refreshNotifications]);

  const submitFeedback = useCallback(async (ticketId, { rating, comment }) => {
    const fb = await submitTicketFeedback(ticketId, { rating, comment }, token);
    setTickets((current) => current.map((t) => (
      (t.id === ticketId || t.ticket_id === ticketId) ? { ...t, feedback: fb } : t
    )));
    return fb;
  }, [token]);

  const markNotificationRead = useCallback(async (id) => {
    if (!USE_MOCK_API && token) {
      await markNotificationReadApi(id, token);
    }
    setNotifications((current) => current.map((item) => (
      item.id === id ? { ...item, read: true, is_read: true } : item
    )));
  }, [token]);

  const markAllNotificationsRead = useCallback(async () => {
    if (!USE_MOCK_API && token) {
      await markAllNotificationsReadApi(token);
    }
    setNotifications((current) => current.map((item) => ({ ...item, read: true, is_read: true })));
  }, [token]);

  const visibleTickets = useMemo(() => (token && userId ? tickets : []), [token, userId, tickets]);
  const visibleNotifications = useMemo(() => (token && userId ? notifications : []), [token, userId, notifications]);

  const value = useMemo(() => ({
    tickets: visibleTickets,
    ticketsLoading,
    ticketsError,
    refreshTickets: triggerTicketRefresh,
    notifications: visibleNotifications,
    notificationsLoading,
    notificationsError,
    refreshNotifications: triggerNotificationRefresh,
    pendingAnalysis,
    runAnalysis,
    confirmTickets,
    setPendingAnalysis,
    replyToTicket,
    submitFeedback,
    markNotificationRead,
    markAllNotificationsRead,
    unreadCount: visibleNotifications.filter((item) => !item.read).length,
  }), [
    visibleTickets,
    ticketsLoading,
    ticketsError,
    triggerTicketRefresh,
    visibleNotifications,
    notificationsLoading,
    notificationsError,
    triggerNotificationRefresh,
    pendingAnalysis,
    runAnalysis,
    confirmTickets,
    setPendingAnalysis,
    replyToTicket,
    submitFeedback,
    markNotificationRead,
    markAllNotificationsRead,
  ]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

// Context hooks are intentionally exported alongside their provider.
// eslint-disable-next-line react-refresh/only-export-components
export function useAppData() {
  const context = useContext(AppDataContext);
  if (!context) throw new Error('useAppData must be used within AppDataProvider.');
  return context;
}
