import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { analyzeConcern } from '../services/aiService';
import { USE_MOCK_API } from '../services/config';
import { getInitialTickets, persistTickets, createTicketsFromAnalysis, fetchMyTickets } from '../services/ticketService';
import { getInitialNotifications, makeTicketNotifications, persistNotifications } from '../services/notificationService';
import { readStorage, writeStorage } from '../services/storage';
import { useAuth } from './AuthContext';

const AppDataContext = createContext(null);
const PENDING_KEY = 'unicare_pending_analysis_v1';

function pendingKeyFor(userId) {
  return userId ? `${PENDING_KEY}:${userId}` : PENDING_KEY;
}

export function AppDataProvider({ children }) {
  const { token, user } = useAuth();
  const userId = user?.id;
  const [tickets, setTickets] = useState(() => getInitialTickets(userId));
  const [ticketsLoadedFor, setTicketsLoadedFor] = useState(USE_MOCK_API ? 'mock' : null);
  const [ticketLoadError, setTicketLoadError] = useState(null);
  const [notifications, setNotifications] = useState(() => getInitialNotifications(userId));
  const [pendingAnalysis, setPendingAnalysis] = useState(() => readStorage(pendingKeyFor(userId), null));
  const ticketsLoading = !USE_MOCK_API && Boolean(token) && ticketsLoadedFor !== token;
  const ticketsError = ticketLoadError?.token === token ? ticketLoadError.message : '';

  useEffect(() => {
    if (USE_MOCK_API && userId) persistTickets(tickets, userId);
  }, [tickets, userId]);
  useEffect(() => {
    if (USE_MOCK_API && userId) persistNotifications(notifications, userId);
  }, [notifications, userId]);

  useEffect(() => {
    if (!USE_MOCK_API || !userId) return undefined;
    const refreshTickets = () => setTickets(getInitialTickets(userId));
    const refreshNotifications = () => setNotifications(getInitialNotifications(userId));
    window.addEventListener('unicare:ticket-updated', refreshTickets);
    window.addEventListener('unicare:notifications-updated', refreshNotifications);
    window.addEventListener('storage', refreshTickets);
    window.addEventListener('storage', refreshNotifications);
    return () => {
      window.removeEventListener('unicare:ticket-updated', refreshTickets);
      window.removeEventListener('unicare:notifications-updated', refreshNotifications);
      window.removeEventListener('storage', refreshTickets);
      window.removeEventListener('storage', refreshNotifications);
    };
  }, [userId]);

  useEffect(() => {
    if (USE_MOCK_API || !token) return undefined;
    let active = true;
    fetchMyTickets(token, userId)
      .then((items) => {
        if (active) {
          setTickets(items);
          setTicketLoadError(null);
          setTicketsLoadedFor(token);
        }
      })
      .catch((error) => {
        if (active) {
          setTicketLoadError({ token, message: error.message || 'Could not load your requests.' });
          setTicketsLoadedFor(token);
        }
      });
    return () => { active = false; };
  }, [token, userId]);
  useEffect(() => {
    if (userId) writeStorage(pendingKeyFor(userId), pendingAnalysis);
  }, [pendingAnalysis, userId]);

  const runAnalysis = useCallback(async (message) => {
    const result = await analyzeConcern(message, token);
    const pending = {
      id: `analysis-${Date.now()}`,
      originalMessage: message,
      createdAt: new Date().toISOString(),
      result,
    };
    setPendingAnalysis(pending);
    return pending;
  }, [token]);

  const confirmTickets = useCallback(async (selectedConcernIds, clarification = '') => {
    if (!pendingAnalysis) throw new Error('There is no analysis ready to confirm.');
    const selected = pendingAnalysis.result.concerns.filter((concern) => selectedConcernIds.includes(concern.id));
    const originalMessage = clarification.trim()
      ? `${pendingAnalysis.originalMessage}\n\nAdditional context from student: ${clarification.trim()}`
      : pendingAnalysis.originalMessage;
    const created = await createTicketsFromAnalysis(pendingAnalysis.result, selected, originalMessage, token);
    setTickets((current) => [...created, ...current]);
    if (USE_MOCK_API) setNotifications((current) => [...makeTicketNotifications(created), ...current]);
    setPendingAnalysis(null);
    return created;
  }, [pendingAnalysis, token]);

  const markNotificationRead = useCallback((id) => {
    setNotifications((current) => current.map((item) => item.id === id ? { ...item, read: true } : item));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((current) => current.map((item) => ({ ...item, read: true })));
  }, []);

  const value = useMemo(() => ({
    tickets,
    ticketsLoading,
    ticketsError,
    notifications,
    pendingAnalysis,
    runAnalysis,
    confirmTickets,
    setPendingAnalysis,
    markNotificationRead,
    markAllNotificationsRead,
    unreadCount: notifications.filter((item) => !item.read).length,
  }), [tickets, ticketsLoading, ticketsError, notifications, pendingAnalysis, runAnalysis, confirmTickets, markNotificationRead, markAllNotificationsRead]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

// Context hooks are intentionally exported alongside their provider.
// eslint-disable-next-line react-refresh/only-export-components
export function useAppData() {
  const context = useContext(AppDataContext);
  if (!context) throw new Error('useAppData must be used within AppDataProvider.');
  return context;
}
