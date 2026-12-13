import { useState } from 'react';
import { MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router';
import { deleteCompanionSession, sendCompanionMessage } from '../../services/companionService';

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'companion',
  content:
    "Hi! I'm the CampusFlow Wellbeing Companion. Share what's on your mind, like study stress, exam pressure, or campus life, and we can work through it one step at a time.",
};

export default function CompanionWidget() {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [handoff, setHandoff] = useState(null);

  const handleSend = async (event) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    setError('');
    setInput('');
    const userMsg = { id: `user-${Date.now()}`, role: 'student', content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const response = await sendCompanionMessage(trimmed, sessionId);
      setSessionId(response.session_id || sessionId);
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'companion',
          content: response.reply,
        },
      ]);
      if (response.handoff_recommended) {
        setHandoff({
          isUrgent: Boolean(response.is_urgent),
          reason: response.handoff_reason,
        });
      }
    } catch (err) {
      setError(err.message || 'CampusFlow Companion is temporarily unavailable.');
    } finally {
      setSending(false);
    }
  };

  const handleReset = async () => {
    setError('');
    setHandoff(null);
    if (sessionId) {
      deleteCompanionSession(sessionId).catch(() => {});
    }
    setSessionId(null);
    setMessages([WELCOME_MESSAGE]);
  };

  return (
    <div className="companion-dock">
      {open ? (
        <section className="companion-panel" aria-label="CampusFlow Wellbeing Companion">
          <header className="companion-panel__header">
            <div className="companion-panel__brand">
              <span className="companion-panel__icon"><Sparkles size={16} /></span>
              <div>
                <strong>CampusFlow Companion</strong>
                <small>Non-clinical wellbeing assistant</small>
              </div>
            </div>
            <div className="companion-panel__actions">
              <button
                type="button"
                className="icon-button"
                onClick={handleReset}
                title="Start fresh conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={() => setOpen(false)}
                title="Close chat"
                aria-label="Close CampusFlow Companion"
              >
                <X size={16} />
              </button>
            </div>
          </header>

          <div className="companion-panel__messages">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`companion-msg companion-msg--${msg.role}`}
              >
                <p>{msg.content}</p>
              </div>
            ))}
            {handoff && (
              <div className={`companion-handoff ${handoff.isUrgent ? 'companion-handoff--urgent' : ''}`}>
                <strong>{handoff.isUrgent ? 'Immediate support recommended' : 'Human support available'}</strong>
                {handoff.reason && <p>{handoff.reason}</p>}
                <Link to="/app/submit" onClick={() => setOpen(false)}>
                  Submit a support concern →
                </Link>
              </div>
            )}
            {error && <p className="companion-error">{error}</p>}
          </div>

          <form className="companion-panel__form" onSubmit={handleSend}>
            <input
              className="text-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask CampusFlow Companion..."
              maxLength={2000}
              disabled={sending}
            />
            <button
              type="submit"
              className="button button--primary button--small"
              disabled={sending || !input.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          className="companion-fab"
          onClick={() => setOpen(true)}
          aria-label="Open CampusFlow Wellbeing Companion"
        >
          <MessageCircle size={18} />
          <span>CampusFlow Companion</span>
        </button>
      )}
    </div>
  );
}
