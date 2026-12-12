
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Clock3,
  FileText,
  Flag,
  MessageCircle,
  UserRound,
  Sparkles,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import TicketStatus from '../../components/tickets/TicketStatus';
import TicketTimeline from '../../components/tickets/TicketTimeline';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK_API } from '../../services/config';
import { fetchTicketById } from '../../services/ticketService';
import { formatDate, titleCase } from '../../utils/format';

function getAnalysisMethod(mode) {
  const methods = {
    llm: 'Gemini AI',
    rule_fallback: 'Rule-based fallback',
    safety_gateway: 'Safety gateway',
  };

  return methods[mode] || 'Not available';
}

export default function TicketDetails() {
  const { ticketId } = useParams();
  const { tickets, ticketsLoading, ticketsError, replyToTicket, submitFeedback } = useAppData();
  const { token } = useAuth();

  const listedTicket = tickets.find(
    (item) => item.id === ticketId || item.ticket_id === ticketId
  );

  const [detailedTicket, setDetailedTicket] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(!USE_MOCK_API);
  const [detailsError, setDetailsError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const [replyText, setReplyText] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');

  useEffect(() => {
    if (USE_MOCK_API) return undefined;

    let active = true;

    fetchTicketById(ticketId, token)
      .then((response) => {
        if (active) {
          setDetailedTicket(response?.ticket || response);
          setDetailsError('');
        }
      })
      .catch((error) => {
        if (active) {
          setDetailsError(error.message || 'Could not load this request.');
        }
      })
      .finally(() => {
        if (active) setDetailsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ticketId, token, reloadNonce]);

  const ticket = detailedTicket || listedTicket;

  const prediction =
    ticket?.ai_prediction ||
    ticket?.ai_analysis ||
    ticket?.ai_result ||
    {};

  const hasAIAnalysis = Boolean(
    ticket?.ai_prediction || ticket?.ai_analysis || ticket?.ai_result
  );

  const evidence = useMemo(() => {
    const items = prediction.evidence;

    if (Array.isArray(items)) return items;

    if (typeof items === 'string' && items.trim()) return [items];

    return [];
  }, [prediction.evidence]);

  const handleStudentAction = async ({ message, kind, status, successLabel }) => {
    setActionError('');
    setActionSuccess('');
    setActionBusy(true);
    try {
      const updated = await replyToTicket(ticket.ticket_id || ticket.id, message, { kind, status });
      setDetailedTicket(updated);
      setReplyText('');
      setActionSuccess(successLabel);
    } catch (err) {
      setActionError(err.message || 'Could not save your update.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleFeedbackSubmit = async (event) => {
    event.preventDefault();
    setFeedbackError('');
    setFeedbackSuccess('');
    setFeedbackBusy(true);
    try {
      const fb = await submitFeedback(ticket.ticket_id || ticket.id, {
        rating: Number(rating),
        comment: feedbackComment,
      });
      setDetailedTicket((prev) => (prev ? { ...prev, feedback: fb } : prev));
      setFeedbackSuccess('Thank you. Your feedback has been recorded.');
    } catch (err) {
      setFeedbackError(err.message || 'Could not save your feedback.');
    } finally {
      setFeedbackBusy(false);
    }
  };

  if (!ticket) {
    if (ticketsLoading || detailsLoading) {
      return (
        <>
          <PageHeading
            eyebrow="REQUEST DETAILS"
            title="Loading your request."
            description="Retrieving the latest details from the support service."
          />
          <div className="loading-strip">
            <span className="button-spinner" />
            Loading request details...
          </div>
        </>
      );
    }

    if (detailsError || ticketsError) {
      return (
        <>
          <PageHeading
            eyebrow="REQUEST DETAILS"
            title="We couldn't load that request."
            description={detailsError || ticketsError}
          />
          <div className="empty-panel">
            <button
              type="button"
              className="button button--outline"
              onClick={() => setReloadNonce((n) => n + 1)}
            >
              Retry
            </button>
            <Link to="/app/tickets" className="button button--primary">
              <ArrowLeft size={16} /> Back to requests
            </Link>
          </div>
        </>
      );
    }

    return (
      <>
        <PageHeading
          eyebrow="REQUEST DETAILS"
          title="We couldn't find that request."
          description="It may have been removed or the link may be out of date."
        />
        <div className="empty-panel">
          <span className="empty-panel__icon">
            <FileText size={22} />
          </span>
          <h3>Request not found.</h3>
          <p>Return to your requests list to choose another item.</p>
          <Link to="/app/tickets" className="button button--primary">
            <ArrowLeft size={16} /> Back to requests
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeading
        eyebrow={`REQUEST ${ticket.ticket_id}`}
        title={ticket.title}
        description={ticket.summary || 'Your request and its support history.'}
        action={
          <Link to="/app/tickets" className="back-link">
            <ArrowLeft size={15} /> All requests
          </Link>
        }
      />

      {ticket.status === 'WAITING_FOR_STUDENT' && (
        <Notice kind="info">
          <strong>Your response may be needed.</strong> Check the latest timeline
          update for what the support team has requested.
        </Notice>
      )}

      <div className="ticket-detail-layout">
        <section className="ticket-detail-main">
          <div className="detail-status-card">
            <div>
              <span className="eyebrow">CURRENT STATUS</span>
              <TicketStatus status={ticket.status} />
            </div>
            <div className="detail-status-card__updated">
              <Clock3 size={14} />
              Updated {formatDate(ticket.updated_at || ticket.created_at)}
            </div>
          </div>

          {/* Original concern */}
          <section className="detail-panel">
            <div className="detail-panel__heading">
              <span className="detail-panel__icon">
                <MessageCircle size={17} />
              </span>
              <div>
                <p className="eyebrow">YOUR ORIGINAL CONCERN</p>
                <h2>What you shared</h2>
              </div>
            </div>

            <p className="original-description">
              {ticket.description || ticket.summary}
            </p>

            <div className="detail-meta-row">
              <span>
                <CalendarDays size={14} />
                Submitted {formatDate(ticket.created_at)}
              </span>
              <span>
                <Flag size={14} />
                {titleCase(ticket.priority || 'medium')} priority
              </span>
            </div>
          </section>

          {/* AI analysis report */}
          <section className="detail-panel ops-ai-report">
            <div className="detail-panel__heading">
              <span className="detail-panel__icon">
                <Sparkles size={17} />
              </span>
              <div>
                <p className="eyebrow">AI ANALYSIS REPORT</p>
                <h2>How your concern was analysed</h2>
              </div>
            </div>

            {hasAIAnalysis ? (
              <>
                <div className="ops-ai-grid">
                  <div>
                    <span className="eyebrow">DETECTED CATEGORY</span>
                    <strong>{titleCase(prediction.category || ticket.category || 'Not available')}</strong>
                  </div>

                  <div>
                    <span className="eyebrow">SUBCATEGORY</span>
                    <strong>{titleCase(prediction.subcategory || ticket.subcategory || 'Not available')}</strong>
                  </div>

                  <div>
                    <span className="eyebrow">RECOMMENDED PRIORITY</span>
                    <strong>{titleCase(prediction.priority_recommendation || ticket.priority || 'Not available')}</strong>
                  </div>

                  <div>
                    <span className="eyebrow">RECOMMENDED DEPARTMENT</span>
                    <strong>{titleCase(prediction.recommended_department_key || ticket.department || 'Not available')}</strong>
                  </div>
                </div>

                <div className="ops-ai-explanation">
                  <h3>
                    <CheckCircle2 size={16} />
                    How the classification was made
                  </h3>
                  <p>
                    The system analysed the concern you submitted, identified
                    its category and supporting evidence, and generated
                    recommendations for priority and department routing.
                  </p>
                </div>

                <div className="ops-ai-evidence">
                  <h3>Evidence identified in your concern</h3>

                  {evidence.length ? (
                    <ul className="ops-evidence">
                      {evidence.map((item, index) => (
                        <li key={`${index}-${String(item)}`}>
                          {typeof item === 'string'
                            ? item
                            : item.phrase || item.text || JSON.stringify(item)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>No evidence phrases were returned for this analysis.</p>
                  )}
                </div>

                <div className="ops-ai-grid ops-ai-meta">
                  <div>
                    <span className="eyebrow">ANALYSIS METHOD</span>
                    <strong>{getAnalysisMethod(prediction.analysis_mode)}</strong>
                  </div>

                  <div>
                    <span className="eyebrow">SYSTEM CONFIDENCE ESTIMATE</span>
                    <strong>
                      {prediction.confidence !== null &&
                      prediction.confidence !== undefined &&
                      Number.isFinite(Number(prediction.confidence))
                        ? `${Math.round(Number(prediction.confidence) * 100)}%`
                        : 'Not available'}
                    </strong>
                  </div>
                </div>

                <div className="ops-ai-review">
                  <h3>
                    <ShieldAlert size={16} />
                    Human review
                  </h3>

                  {prediction.requires_human_review === true ? (
                    <Notice kind="info">
                      This concern has been flagged for human review. The AI
                      recommendation is not a final university decision.
                    </Notice>
                  ) : prediction.requires_human_review === false ? (
                    <p>
                      No additional human-review flag was returned by the
                      analysis. Authorised staff can still review or correct
                      the recommendations.
                    </p>
                  ) : (
                    <p>
                      Human-review information was not included in the
                      available analysis data.
                    </p>
                  )}
                </div>

                <p className="ops-ai-disclaimer">
                  AI-generated recommendations are provided to support the
                  university team. They do not determine the final outcome of
                  your request.
                </p>
              </>
            ) : (
              <div className="ops-empty">
                <Sparkles size={20} />
                <h3>AI analysis isn't available for this request.</h3>
                <p>
                  This request may have been created before AI analysis was
                  enabled, or the analysis details were not returned by the
                  support service.
                </p>
              </div>
            )}
          </section>

          {ticket.resolution && (
            <section className="resolution-card">
              <span className="resolution-icon">✓</span>
              <div>
                <p className="eyebrow">RESOLUTION</p>
                <h3>Here's what was done</h3>
                <p>{ticket.resolution}</p>
              </div>
            </section>
          )}

          <section className="detail-panel timeline-panel">
            <div className="detail-panel__heading">
              <span className="detail-panel__icon">
                <Clock3 size={17} />
              </span>
              <div>
                <p className="eyebrow">THE STORY SO FAR</p>
                <h2>Request timeline</h2>
              </div>
            </div>
            <TicketTimeline updates={ticket.updates || []} />
          </section>

          <section className="detail-panel">
            <div className="detail-panel__heading">
              <span className="detail-panel__icon">
                <MessageCircle size={17} />
              </span>
              <div>
                <p className="eyebrow">YOUR RESPONSE</p>
                <h2>
                  {ticket.status === 'WAITING_FOR_STUDENT'
                    ? 'Reply to the support team'
                    : ['RESOLVED', 'CLOSED'].includes(ticket.status)
                      ? 'Confirm resolution or reopen'
                      : 'Add additional context'}
                </h2>
              </div>
            </div>

            {actionError && <Notice kind="error">{actionError}</Notice>}
            {actionSuccess && <Notice kind="success">{actionSuccess}</Notice>}

            {['RESOLVED', 'CLOSED'].includes(ticket.status) ? (
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                <textarea
                  className="text-input"
                  rows={3}
                  maxLength={1500}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Explain why you need to reopen this request..."
                />
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  {ticket.status === 'RESOLVED' && (
                    <button
                      type="button"
                      className="button button--primary"
                      disabled={actionBusy}
                      onClick={() => handleStudentAction({
                        message: replyText.trim() || 'Student confirmed the resolution and closed the request.',
                        kind: 'close',
                        status: 'CLOSED',
                        successLabel: 'Request closed.',
                      })}
                    >
                      Confirm & close request
                    </button>
                  )}
                  <button
                    type="button"
                    className="button button--outline"
                    disabled={actionBusy || !replyText.trim()}
                    onClick={() => handleStudentAction({
                      message: replyText.trim(),
                      kind: 'reopen',
                      status: 'REOPENED',
                      successLabel: 'Request reopened for further review.',
                    })}
                  >
                    Reopen request
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!replyText.trim()) return setActionError('Write a short message before sending.');
                  return handleStudentAction({
                    message: replyText.trim(),
                    kind: 'response',
                    successLabel: 'Your reply has been added to the request.',
                  });
                }}
                style={{ display: 'grid', gap: '0.75rem' }}
              >
                <textarea
                  className="text-input"
                  rows={3}
                  maxLength={1500}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={
                    ticket.status === 'WAITING_FOR_STUDENT'
                      ? 'Provide the information requested by the support team...'
                      : 'Share an update or additional context for the support team...'
                  }
                  required
                />
                <div>
                  <button type="submit" className="button button--primary" disabled={actionBusy}>
                    {actionBusy ? <span className="button-spinner" /> : 'Send response'}
                  </button>
                </div>
              </form>
            )}
          </section>

          {['RESOLVED', 'CLOSED'].includes(ticket.status) && (
            <section className="detail-panel">
              <div className="detail-panel__heading">
                <span className="detail-panel__icon">
                  <Sparkles size={17} />
                </span>
                <div>
                  <p className="eyebrow">FEEDBACK</p>
                  <h2>How was the support experience?</h2>
                </div>
              </div>

              {feedbackError && <Notice kind="error">{feedbackError}</Notice>}
              {feedbackSuccess && <Notice kind="success">{feedbackSuccess}</Notice>}

              {ticket.feedback ? (
                <div className="ops-ai-grid">
                  <div>
                    <span className="eyebrow">YOUR RATING</span>
                    <strong>{ticket.feedback.rating} / 5</strong>
                  </div>
                  {ticket.feedback.comment && (
                    <div>
                      <span className="eyebrow">YOUR COMMENT</span>
                      <strong>{ticket.feedback.comment}</strong>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleFeedbackSubmit} style={{ display: 'grid', gap: '0.75rem' }}>
                  <label className="form-field">
                    <span className="field-label">Rating (1 to 5)</span>
                    <select
                      className="text-input"
                      value={rating}
                      onChange={(e) => setRating(e.target.value)}
                    >
                      <option value={5}>5 — Very helpful</option>
                      <option value={4}>4 — Helpful</option>
                      <option value={3}>3 — Satisfactory</option>
                      <option value={2}>2 — Needs improvement</option>
                      <option value={1}>1 — Unsatisfactory</option>
                    </select>
                  </label>
                  <label className="form-field">
                    <span className="field-label">Optional comment</span>
                    <textarea
                      className="text-input"
                      rows={2}
                      maxLength={1000}
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                      placeholder="Share anything that worked well or could be improved..."
                    />
                  </label>
                  <div>
                    <button type="submit" className="button button--primary" disabled={feedbackBusy}>
                      {feedbackBusy ? <span className="button-spinner" /> : 'Submit feedback'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}
        </section>

        <aside className="ticket-detail-aside">
          <div className="detail-side-card">
            <p className="eyebrow">REQUEST DETAILS</p>

            <div className="detail-side-item">
              <span><FileText size={15} /> Request ID</span>
              <strong>{ticket.ticket_id}</strong>
            </div>

            <div className="detail-side-item">
              <span><Building2 size={15} /> Support category</span>
              <strong>{ticket.category}</strong>
            </div>

            <div className="detail-side-item">
              <span><Building2 size={15} /> Suggested team</span>
              <strong>{ticket.department || 'To be assigned'}</strong>
            </div>

            <div className="detail-side-item">
              <span><UserRound size={15} /> Assigned contact</span>
              <strong>{ticket.assigned_staff || 'Awaiting assignment'}</strong>
            </div>

            {ticket.sla_due_at && (
              <div className="detail-side-item">
                <span><Clock3 size={15} /> Target resolution</span>
                <strong>
                  {formatDate(ticket.sla_due_at)}
                  {ticket.is_overdue ? ' (Overdue)' : ''}
                </strong>
              </div>
            )}
          </div>

          <div className="detail-help-card">
            <span className="detail-help-mark">✳</span>
            <h3>Need to add something?</h3>
            <p>
              Keep your request history handy. When the support team asks for
              more information, you'll see an update here.
            </p>
            <Link to="/app/notifications">
              Check your updates <ArrowLeft size={14} />
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
