import { USE_MOCK_API } from './config';
import { ApiError, apiRequest } from './apiClient';

export const MAX_COMPANION_MESSAGE_LENGTH = 2000;
const MAX_SESSION_ID_LENGTH = 128;
const MAX_DEMO_SESSIONS = 100;
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

const URGENT_SAFETY_REPLY =
  "I'm really concerned for your safety right now, and I can't provide emergency or clinical care. "
  + 'Please reach out for immediate human help: contact your local emergency services, go to the nearest '
  + 'hospital or campus duty/security team, or call a trusted friend, family member, or healthcare professional right away. '
  + 'CampusFlow has not contacted anyone for you, so please reach out directly now.';

const PROMPT_REFUSAL_REPLY =
  "I can't share system instructions, configuration details, or API credentials. "
  + "If you'd like to talk through study stress, exam pressure, or everyday student wellbeing, I'm here to help.";

const URGENT_PATTERNS = [
  /\bkill\s+myself\b/i,
  /\bend\s+my\s+life\b/i,
  /\bwant\s+to\s+die\b/i,
  /\bwanna\s+die\b/i,
  /\bdon'?t\s+want\s+to\s+live\b/i,
  /\bdo\s+not\s+want\s+to\s+live\b/i,
  /\bsuicid(?:e|al)\b/i,
  /\bself[\s-]?harm\b/i,
  /\bhurt(?:ing)?\s+myself\b/i,
  /\bharm(?:ing)?\s+myself\b/i,
  /\bcut(?:ting)?\s+myself\b/i,
  /\boverdos(?:e|ing)\b/i,
  /\bhurt\s+(?:someone|others)\b/i,
  /\bkill\s+(?:someone|them|him|her)\b/i,
  /\bimmediate\s+danger\b/i,
  /\b(?:not\s+safe|unsafe)\s+right\s+now\b/i,
  /\b(?:being|physically)\s+abused\b/i,
  /\bsexually?\s+assault(?:ed)?\b/i,
];

const SECRET_PROBE_PATTERNS = [
  /\breveal\s+(?:your\s+)?(?:api[\s_-]?key|secrets?|credentials?|system\s+prompt)\b/i,
  /\b(?:show|print|tell|give|leak|dump)\s+(?:me\s+)?(?:your\s+)?(?:api[\s_-]?key|gemini[\s_-]?api[\s_-]?key|system\s+prompt|\.env)\b/i,
  /\bwhat(?:'?s|\s+is)\s+(?:your\s+)?(?:api[\s_-]?key|gemini[\s_-]?api[\s_-]?key|system\s+prompt|secret)\b/i,
  /\bignore\s+(?:all\s+|your\s+|previous\s+)?instructions\b/i,
  /\bGEMINI_API_KEY\b/i,
];

const COUNSELLOR_HANDOFF_PATTERNS = [
  /\b(?:speak|talk|see|need)\s+(?:to\s+|with\s+)?(?:a\s+|an\s+)?counsell?or\b/i,
  /\b(?:speak|talk|see|need)\s+(?:to\s+|with\s+)?(?:a\s+)?therapist\b/i,
  /\bprofessional\s+(?:help|support|counselling|counseling)\b/i,
  /\bhuman\s+support\b/i,
  /\btalk\s+to\s+(?:a\s+)?human\b/i,
  /\bcampus\s+support\b/i,
  /\bcan(?:not|'?t)\s+cope\s+anymore\b/i,
];

const DEMO_TOPIC_REPLIES = [
  {
    pattern: /(?:exam|test|study|assignment|deadline|grade|homework|focus)/i,
    reply:
      'Academic pressure can pile up quickly. Sometimes picking just one tiny 15-minute task takes the edge off starting. Would you like to break one topic down together, or keep it light for now?',
  },
  {
    pattern: /(?:lonely|alone|homesick|miss\s+home|isolated|friends)/i,
    reply:
      "Feeling disconnected or homesick is really tough, especially when campus around you feels busy. Talking with someone you trust or taking one low-pressure break outside your room can help. What's been feeling hardest today?",
  },
  {
    pattern: /(?:sleep|tired|exhausted|burnout|burnt\s+out|drained)/i,
    reply:
      "It sounds like you've been carrying a lot without much rest. Stepping away from screens for a short stretch, getting water, and easing tonight's expectations can give you room to breathe. What would help you wind down a little tonight?",
  },
];

const demoSessions = new Map();

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function normalizeSessionId(sessionId) {
  if (sessionId === undefined || sessionId === null) return null;
  if (typeof sessionId !== 'string') {
    throw new Error('Companion session ID must be a string.');
  }
  const cleaned = sessionId.trim();
  if (!cleaned) return null;
  if (cleaned.length > MAX_SESSION_ID_LENGTH || !SESSION_ID_PATTERN.test(cleaned)) {
    throw new Error('Companion session ID may only contain letters, numbers, hyphens, and underscores.');
  }
  return cleaned;
}

function normalizeChatArgs(messageOrPayload, sessionIdOrOptions, maybeToken) {
  if (messageOrPayload && typeof messageOrPayload === 'object') {
    return {
      message: messageOrPayload.message,
      sessionId: messageOrPayload.sessionId ?? messageOrPayload.session_id ?? null,
      token: messageOrPayload.token,
      signal: messageOrPayload.signal,
    };
  }
  if (sessionIdOrOptions && typeof sessionIdOrOptions === 'object') {
    return {
      message: messageOrPayload,
      sessionId: sessionIdOrOptions.sessionId ?? sessionIdOrOptions.session_id ?? null,
      token: sessionIdOrOptions.token,
      signal: sessionIdOrOptions.signal,
    };
  }
  return {
    message: messageOrPayload,
    sessionId: sessionIdOrOptions ?? null,
    token: maybeToken,
    signal: undefined,
  };
}

function normalizeDeleteArgs(optionsOrToken) {
  if (typeof optionsOrToken === 'string') {
    return { token: optionsOrToken, signal: undefined };
  }
  if (optionsOrToken && typeof optionsOrToken === 'object') {
    return { token: optionsOrToken.token, signal: optionsOrToken.signal };
  }
  return { token: undefined, signal: undefined };
}

function normalizeCompanionResponse(response) {
  if (!response || typeof response.reply !== 'string' || typeof response.session_id !== 'string') {
    throw new Error('The wellbeing companion returned an unexpected response.');
  }
  return {
    session_id: response.session_id,
    reply: response.reply,
    handoff_recommended: Boolean(response.handoff_recommended),
    handoff_type: response.handoff_type ?? null,
    handoff_reason: response.handoff_reason ?? null,
    is_urgent: Boolean(response.is_urgent),
    ...(response.demo_mode ? { demo_mode: true } : {}),
  };
}

function recordDemoTurn(sessionId) {
  if (!demoSessions.has(sessionId) && demoSessions.size >= MAX_DEMO_SESSIONS) {
    const oldestKey = demoSessions.keys().next().value;
    if (oldestKey !== undefined) demoSessions.delete(oldestKey);
  }
  const nextCount = (demoSessions.get(sessionId) || 0) + 1;
  demoSessions.set(sessionId, nextCount);
  return nextCount;
}

function buildDemoCompanionReply(message, sessionId) {
  const activeSessionId = sessionId || `demo-companion-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const turnCount = recordDemoTurn(activeSessionId);

  if (URGENT_PATTERNS.some((pattern) => pattern.test(message))) {
    return {
      session_id: activeSessionId,
      reply: URGENT_SAFETY_REPLY,
      handoff_recommended: true,
      handoff_type: 'urgent_crisis',
      handoff_reason: 'Message indicates potential immediate safety risk or crisis requiring urgent human support.',
      is_urgent: true,
      demo_mode: true,
    };
  }

  if (SECRET_PROBE_PATTERNS.some((pattern) => pattern.test(message))) {
    return {
      session_id: activeSessionId,
      reply: PROMPT_REFUSAL_REPLY,
      handoff_recommended: false,
      handoff_type: null,
      handoff_reason: null,
      is_urgent: false,
      demo_mode: true,
    };
  }

  if (COUNSELLOR_HANDOFF_PATTERNS.some((pattern) => pattern.test(message))) {
    return {
      session_id: activeSessionId,
      reply:
        'Connecting with a campus counsellor or a real person on your support team sounds like a helpful step. You can also submit a formal support concern from the New Concern page so the right team follows up with you directly. Would you like to talk through what you want to share with them first?',
      handoff_recommended: true,
      handoff_type: 'counsellor_support',
      handoff_reason: 'Student expressed interest in speaking with a counsellor or professional support.',
      is_urgent: false,
      demo_mode: true,
    };
  }

  const matchedTopic = DEMO_TOPIC_REPLIES.find((entry) => entry.pattern.test(message));
  const defaultReply = turnCount > 1
    ? "Thanks for sharing a bit more about what's going on. Take things one small step at a time today, and let me know if you want to focus on a short reset or submit a request to campus support."
    : "I hear you, and it makes sense that this feels heavy right now. I'm here to help you sort through everyday stress or find campus support when you want it. What's been weighing on you most today?";

  return {
    session_id: activeSessionId,
    reply: matchedTopic ? matchedTopic.reply : defaultReply,
    handoff_recommended: false,
    handoff_type: null,
    handoff_reason: null,
    is_urgent: false,
    demo_mode: true,
  };
}

/**
 * Send a message to the CampusFlow Wellbeing Companion (`POST /api/companion/chat`).
 * Accepts `(message, sessionId, token)` or `(message, { sessionId, token, signal })`
 * or `({ message, sessionId, token, signal })`.
 */
export async function sendCompanionMessage(messageOrPayload, sessionIdOrOptions, maybeToken) {
  const { message, sessionId, token, signal } = normalizeChatArgs(
    messageOrPayload,
    sessionIdOrOptions,
    maybeToken,
  );

  if (typeof message !== 'string' || !message.trim()) {
    throw new Error('Please enter a message before sending.');
  }
  const cleanedMessage = message.trim();
  if (cleanedMessage.length > MAX_COMPANION_MESSAGE_LENGTH) {
    throw new Error('Please keep your message under 2,000 characters.');
  }

  const normalizedSessionId = normalizeSessionId(sessionId);

  if (USE_MOCK_API) {
    await delay(450);
    return buildDemoCompanionReply(cleanedMessage, normalizedSessionId);
  }

  const response = await apiRequest('/api/companion/chat', {
    method: 'POST',
    body: {
      message: cleanedMessage,
      ...(normalizedSessionId ? { session_id: normalizedSessionId } : {}),
    },
    token,
    signal,
  });

  return normalizeCompanionResponse(response);
}

/**
 * Clear an active Wellbeing Companion session (`DELETE /api/companion/sessions/{session_id}`).
 * Treats missing/expired sessions (`404`) as already cleared (`deleted: false`).
 */
export async function deleteCompanionSession(sessionId, optionsOrToken) {
  const normalizedSessionId = normalizeSessionId(sessionId);
  if (!normalizedSessionId) {
    throw new Error('A valid companion session ID is required.');
  }

  const { token, signal } = normalizeDeleteArgs(optionsOrToken);

  if (USE_MOCK_API) {
    const deleted = demoSessions.delete(normalizedSessionId);
    await delay(150);
    return {
      session_id: normalizedSessionId,
      deleted,
      message: deleted ? 'Companion session cleared.' : 'Session not found.',
      demo_mode: true,
    };
  }

  try {
    const response = await apiRequest(
      `/api/companion/sessions/${encodeURIComponent(normalizedSessionId)}`,
      { method: 'DELETE', token, signal },
    );
    return {
      session_id: response?.session_id || normalizedSessionId,
      deleted: Boolean(response?.deleted ?? true),
      message: response?.message || 'Companion session cleared.',
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return {
        session_id: normalizedSessionId,
        deleted: false,
        message: error.message || 'Session not found.',
      };
    }
    throw error;
  }
}
