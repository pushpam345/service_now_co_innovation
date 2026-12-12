
import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  MessageSquare,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import TicketStatus from '../../components/tickets/TicketStatus';
import TicketTimeline from '../../components/tickets/TicketTimeline';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK_API } from '../../services/config';
import {
  addDemoTicketUpdate,
  assignDemoTicket,
  fetchStaffTicket,
} from '../../services/staffService';
import { TICKET_STATUSES } from '../../utils/constants';
import { formatDate, titleCase } from '../../utils/format';
import { normalizeRole } from '../../utils/roles';

const revealUp = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.08,
    },
  },
};

function assignedName(ticket) {
  if (typeof ticket.assigned_staff === 'string') return ticket.assigned_staff;
  return ticket.assigned_staff?.name
    || ticket.assignee?.name
    || ticket.assigned_staff_id
    || ticket.assignee_id
    || 'Unassigned';
}

export default function ManageTicket() {
  const { ticketId } = useParams();
  const { user, token } = useAuth();
  const isAdmin = normalizeRole(user?.role) === 'ADMIN';

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionType, setActionType] = useState('update');
  const [nextStatus, setNextStatus] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;

    fetchStaffTicket(ticketId, user, token)
      .then((result) => {
        if (active) {
          setTicket(result);
          setNextStatus(result?.status || 'OPEN');
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'Could not load this request.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ticketId, user, token]);

  const prediction = ticket?.ai_prediction
    || ticket?.ai_analysis
    || ticket?.ai_result
    || {};

  const evidence = useMemo(
    () => Array.isArray(prediction.evidence)
      ? prediction.evidence
      : prediction.evidence ? [prediction.evidence] : [],
    [prediction.evidence],
  );

  const handleAssign = () => {
    setError('');
    setSuccess('');

    try {
      const updated = assignDemoTicket(ticket.id || ticket.ticket_id, user);
      setTicket(updated);
      setNextStatus(updated.status);
      setSuccess('This request has been assigned to you.');
    } catch (actionError) {
      setError(actionError.message || 'Could not assign this request.');
    }
  };

  const handleSubmitUpdate = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!message.trim()) {
      setError('Add a short note so the student can understand what changed.');
      return;
    }

    setSaving(true);

    try {
      const kind = actionType === 'request'
        ? 'request'
        : actionType === 'resolve'
          ? 'resolved'
          : 'update';

      const status = actionType === 'request'
        ? 'WAITING_FOR_STUDENT'
        : actionType === 'resolve'
          ? 'RESOLVED'
          : nextStatus;

      const updated = addDemoTicketUpdate(
        ticket.id || ticket.ticket_id,
        { message, kind, status, user },
      );

      setTicket(updated);
      setNextStatus(updated.status);
      setMessage('');

      setSuccess(
        actionType === 'request'
          ? 'Information request sent to the student.'
          : actionType === 'resolve'
            ? 'Request marked as resolved.'
            : 'Request update saved.',
      );
    } catch (actionError) {
      setError(actionError.message || 'Could not save this update.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <>
        <PageHeading
          eyebrow="REQUEST DETAILS"
          title="Loading request."
          description="Retrieving the request and its latest history."
        />
        <motion.div
          className="ops-loading"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <span className="button-spinner" />
          Loading request...
        </motion.div>
      </>
    );
  }

  if (error && !ticket) {
    return (
      <>
        <PageHeading
          eyebrow="REQUEST DETAILS"
          title="Request unavailable."
          description={error}
          action={
            <Link
              to={isAdmin ? '/admin/tickets' : '/staff/tickets'}
              className="back-link"
            >
              <ArrowLeft size={15} /> Back to requests
            </Link>
          }
        />
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Notice kind="error">{error}</Notice>
        </motion.div>
      </>
    );
  }

  if (!ticket) {
    return (
      <>
        <PageHeading
          eyebrow="REQUEST DETAILS"
          title="Request not found."
          description="This request may be outside your department or assigned to another staff member."
          action={
            <Link
              to={isAdmin ? '/admin/tickets' : '/staff/tickets'}
              className="back-link"
            >
              <ArrowLeft size={15} /> Back to requests
            </Link>
          }
        />

        <motion.div
          className="ops-empty"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <ShieldAlert size={22} />
          <h3>You don't have access to this request.</h3>
          <p>
            Only requests visible to your role and department can be opened here.
          </p>
        </motion.div>
      </>
    );
  }

  const unassigned = !ticket.assigned_staff
    && !ticket.assigned_staff_id
    && !ticket.assignee
    && !ticket.assignee_id;

  const suggestedPriority = prediction.priority_recommendation || prediction.priority;
  const suggestedDepartment = prediction.recommended_department_key || prediction.department_key;

  return (
    <>
      {/* Page heading */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        <PageHeading
          eyebrow={`REQUEST ${ticket.ticket_id || ticket.id}`}
          title={ticket.title || 'Student support request'}
          description={ticket.summary || ticket.ai_summary || 'Review the student concern and its support history.'}
          action={
            <Link
              to={isAdmin ? '/admin/tickets' : '/staff/tickets'}
              className="back-link"
            >
              <ArrowLeft size={15} /> All requests
            </Link>
          }
        />
      </motion.div>

      {/* Notices */}
      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
          >
            <Notice kind="success">
              <CheckCircle2 size={15} /> {success}
            </Notice>
          </motion.div>
        )}

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
          >
            <Notice kind="error">{error}</Notice>
          </motion.div>
        )}
      </AnimatePresence>

      {!USE_MOCK_API && !isAdmin && (
        <Notice kind="info">
          Staff update and assignment endpoints are not available in the current backend contract. The request is shown read-only.
        </Notice>
      )}

      {USE_MOCK_API && !isAdmin && (
        <Notice kind="info">
          Prototype mode: staff actions update the shared student ticket history and in-app notification record in this browser.
        </Notice>
      )}

      {isAdmin && (
        <Notice kind="info">
          Administrator view is read-only. Staff workflow actions are restricted to the assigned team.
        </Notice>
      )}

      <div className="ops-ticket-layout">
        <motion.div
          className="ops-ticket-main"
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
        >
          {/* Status */}
          <motion.section
            className="ops-ticket-status"
            variants={revealUp}
          >
            <div>
              <p className="eyebrow">CURRENT STATUS</p>
              <TicketStatus status={ticket.status} />
            </div>

            <div className="ops-ticket-status__meta">
              <span>
                Priority <strong>{titleCase(ticket.priority || 'Medium')}</strong>
              </span>
              <span>
                Submitted <strong>{formatDate(ticket.created_at)}</strong>
              </span>
            </div>
          </motion.section>

          {/* Student message */}
          <motion.section
            className="ops-panel ops-ticket-section"
            variants={revealUp}
          >
            <div className="ops-panel__heading">
              <div>
                <p className="eyebrow">STUDENT MESSAGE</p>
                <h2>What the student shared</h2>
              </div>
              <motion.span
                initial={{ rotate: -15, scale: 0.8 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ duration: 0.5, ease: 'backOut' }}
              >
                <MessageSquare size={18} />
              </motion.span>
            </div>

            <p className="ops-student-message">
              {ticket.description || ticket.summary || 'No description was included.'}
            </p>

            {(ticket.ai_summary || prediction.summary) && (
              <motion.div
                className="ops-ai-summary"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, duration: 0.55 }}
              >
                <p className="eyebrow">AI-GENERATED SUMMARY</p>
                <p>{ticket.ai_summary || prediction.summary}</p>
              </motion.div>
            )}
          </motion.section>

          {/* AI classification */}
          <motion.section
            className="ops-panel ops-ticket-section"
            variants={revealUp}
          >
            <div className="ops-panel__heading">
              <div>
                <p className="eyebrow">AI CONTEXT</p>
                <h2>Classification and evidence</h2>
              </div>
              <motion.span
                className="ops-ai-badge"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3, duration: 0.4 }}
              >
                Recommendation
              </motion.span>
            </div>

            <motion.div
              className="ops-ai-grid"
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
            >
              {[
                {
                  label: 'Suggested category',
                  value: titleCase(prediction.category || ticket.category || 'General'),
                },
                {
                  label: 'Suggested subcategory',
                  value: titleCase(prediction.subcategory || ticket.subcategory || 'Not specified'),
                },
                {
                  label: 'Suggested priority',
                  value: titleCase(suggestedPriority || ticket.priority || 'Not specified'),
                },
                {
                  label: 'Suggested department',
                  value: titleCase(suggestedDepartment || ticket.department || 'Not specified'),
                },
              ].map((item) => (
                <motion.div key={item.label} variants={revealUp}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </motion.div>
              ))}
            </motion.div>

            {evidence.length > 0 && (
              <motion.div
                className="ops-evidence"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.5 }}
              >
                <span>Evidence from the student's message</span>
                <div>
                  {evidence.map((phrase, index) => (
                    <motion.q
                      key={`${phrase}-${index}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.35 + index * 0.1 }}
                    >
                      {phrase}
                    </motion.q>
                  ))}
                </div>
              </motion.div>
            )}

            <p className="ops-ai-disclaimer">
              AI suggestions support staff review and are not a final university decision.
            </p>
          </motion.section>

          {/* Resolution */}
          <AnimatePresence>
            {ticket.resolution && (
              <motion.section
                className="ops-resolution"
                initial={{ opacity: 0, y: 15, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.5 }}
              >
                <CheckCircle2 size={18} />
                <div>
                  <p className="eyebrow">RESOLUTION NOTE</p>
                  <p>{ticket.resolution}</p>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* History */}
          <motion.section
            className="ops-panel ops-ticket-section"
            variants={revealUp}
          >
            <div className="ops-panel__heading">
              <div>
                <p className="eyebrow">ACTIVITY</p>
                <h2>Request history</h2>
              </div>
            </div>

            <TicketTimeline updates={ticket.updates || ticket.history || []} />
          </motion.section>

          {/* Staff actions */}
          {!isAdmin && USE_MOCK_API && (
            <motion.section
              className="ops-panel ops-action-panel"
              variants={revealUp}
            >
              <div className="ops-panel__heading">
                <div>
                  <p className="eyebrow">STAFF ACTION</p>
                  <h2>Keep the student informed</h2>
                </div>
                <motion.span
                  initial={{ rotate: -15, scale: 0.8 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ duration: 0.5 }}
                >
                  <ClipboardCheck size={18} />
                </motion.span>
              </div>

              {unassigned && (
                <motion.div
                  className="ops-assign-row"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.45 }}
                >
                  <span>
                    <strong>Not assigned yet</strong>
                    <small>
                      Assign this department request to your account to begin.
                    </small>
                  </span>

                  <motion.button
                    type="button"
                    className="button button--outline"
                    onClick={handleAssign}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                  >
                    Assign to me
                  </motion.button>
                </motion.div>
              )}

              <form onSubmit={handleSubmitUpdate}>
                <div className="ops-action-fields">
                  <label className="form-field">
                    <span className="field-label">Action</span>
                    <select
                      className="text-input"
                      value={actionType}
                      onChange={(event) => setActionType(event.target.value)}
                    >
                      <option value="update">Post an update</option>
                      <option value="request">Request more information</option>
                      <option value="resolve">Resolve this request</option>
                    </select>
                  </label>

                  <AnimatePresence>
                    {actionType === 'update' && (
                      <motion.label
                        className="form-field"
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        transition={{ duration: 0.25 }}
                      >
                        <span className="field-label">Status</span>
                        <select
                          className="text-input"
                          value={nextStatus}
                          onChange={(event) => setNextStatus(event.target.value)}
                        >
                          {TICKET_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {titleCase(status)}
                            </option>
                          ))}
                        </select>
                      </motion.label>
                    )}
                  </AnimatePresence>
                </div>

                <label className="form-field">
                  <span className="field-label">
                    {actionType === 'request'
                      ? 'What information is needed?'
                      : actionType === 'resolve'
                        ? 'Resolution summary'
                        : 'Message for the student'}
                  </span>

                  <textarea
                    className="text-input ops-action-message"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    maxLength={1500}
                    rows={4}
                    placeholder="Write a clear, respectful note..."
                    required
                  />
                </label>

                <div className="ops-action-footer">
                  <span>
                    <UserRound size={14} />
                    This update will appear in the student's timeline and notifications.
                  </span>

                  <motion.button
                    type="submit"
                    className="button button--primary"
                    disabled={saving}
                    whileHover={!saving ? { y: -2 } : {}}
                    whileTap={!saving ? { scale: 0.97 } : {}}
                  >
                    {saving ? <span className="button-spinner" /> : 'Save update'}
                  </motion.button>
                </div>
              </form>
            </motion.section>
          )}
        </motion.div>

        {/* Right-side details */}
        <motion.aside
          className="ops-ticket-aside"
          initial={{ opacity: 0, x: 25 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{
            duration: 0.75,
            delay: 0.3,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <motion.section
            className="ops-panel ops-detail-card"
            whileHover={{ y: -3 }}
            transition={{ duration: 0.25 }}
          >
            <p className="eyebrow">REQUEST DETAILS</p>

            {[
              {
                icon: FileText,
                label: 'Request ID',
                value: ticket.ticket_id || ticket.id,
              },
              {
                icon: Building2,
                label: 'Department',
                value: ticket.department || titleCase(ticket.department_key || 'Unassigned'),
              },
              {
                icon: UserRound,
                label: 'Assigned to',
                value: assignedName(ticket),
              },
              {
                icon: ClipboardCheck,
                label: 'Category',
                value: titleCase(ticket.category || 'General'),
              },
            ].map((item, index) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + index * 0.1, duration: 0.4 }}
              >
                <span>
                  <item.icon size={15} /> {item.label}
                </span>
                <strong>{item.value}</strong>
              </motion.div>
            ))}
          </motion.section>

          <motion.div
            className="ops-private-note"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65, duration: 0.55 }}
            whileHover={{ y: -3 }}
          >
            <ShieldAlert size={17} />
            <div>
              <strong>Handle with care</strong>
              <p>
                Keep replies factual, respectful, and limited to information needed to support this student.
              </p>
            </div>
          </motion.div>
        </motion.aside>
      </div>
    </>
  );
}
