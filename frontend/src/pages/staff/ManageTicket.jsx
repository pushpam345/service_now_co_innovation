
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
  assignStaffTicket,
  fetchDepartmentStaffWorkload,
  fetchStaffTicket,
  saveStaffTicketUpdate,
  updateTicketReviewMetadata,
} from '../../services/staffService';
import { fetchDepartments } from '../../services/adminService';
import { CONCERN_CATEGORIES, PRIORITIES } from '../../utils/constants';
import { formatDate, titleCase } from '../../utils/format';
import { normalizeRole } from '../../utils/roles';

const ALLOWED_TRANSITIONS = {
  OPEN: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_STUDENT', 'RESOLVED', 'CLOSED'],
  ASSIGNED: ['ASSIGNED', 'OPEN', 'IN_PROGRESS', 'WAITING_FOR_STUDENT', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['IN_PROGRESS', 'ASSIGNED', 'WAITING_FOR_STUDENT', 'RESOLVED', 'CLOSED'],
  WAITING_FOR_STUDENT: ['WAITING_FOR_STUDENT', 'OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['RESOLVED', 'CLOSED', 'REOPENED'],
  CLOSED: ['CLOSED', 'REOPENED'],
  REOPENED: ['REOPENED', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_STUDENT', 'RESOLVED', 'CLOSED'],
};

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

function getAnalysisMethod(mode) {
  const methods = {
    llm: 'Gemini AI',
    rule_fallback: 'Rule-based fallback',
    safety_gateway: 'Safety gateway',
  };

  return methods[mode] || 'Not available';
}

export default function ManageTicket() {
  const { ticketId } = useParams();
  const { user, token } = useAuth();
  const isAdmin = normalizeRole(user?.role) === 'ADMIN';

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [actionType, setActionType] = useState('update');
  const [nextStatus, setNextStatus] = useState('');
  const [message, setMessage] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [success, setSuccess] = useState('');

  const [staffOptions, setStaffOptions] = useState([]);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [departments, setDepartments] = useState([]);
  const [overridePriority, setOverridePriority] = useState('MEDIUM');
  const [overrideCategory, setOverrideCategory] = useState('');
  const [overrideDeptKey, setOverrideDeptKey] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  useEffect(() => {
    let active = true;

    fetchStaffTicket(ticketId, user, token)
      .then((result) => {
        if (active) {
          setTicket(result);
          setNextStatus(result?.status || 'OPEN');
          setSelectedStaffId(result?.assigned_staff_id || '');
          setOverridePriority(result?.priority || 'MEDIUM');
          setOverrideCategory(result?.category || '');
          setOverrideDeptKey(result?.department_key || '');
          setError('');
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
  }, [ticketId, user, token, reloadNonce]);

  useEffect(() => {
    if (USE_MOCK_API || !ticket?.department_key) return undefined;
    let active = true;
    fetchDepartmentStaffWorkload(ticket.department_key, token)
      .then((list) => { if (active) setStaffOptions(list); })
      .catch(() => { if (active) setStaffOptions([]); });

    if (isAdmin) {
      fetchDepartments(token, false)
        .then((list) => { if (active) setDepartments(list); })
        .catch(() => { if (active) setDepartments([]); });
    }
    return () => { active = false; };
  }, [ticket?.department_key, token, isAdmin]);

  const prediction = ticket?.ai_prediction
    || ticket?.ai_analysis
    || ticket?.ai_result
    || {};

  const hasAIAnalysis = Boolean(
    ticket?.ai_prediction || ticket?.ai_analysis || ticket?.ai_result,
  );

  const evidence = useMemo(
    () => Array.isArray(prediction.evidence)
      ? prediction.evidence
      : prediction.evidence ? [prediction.evidence] : [],
    [prediction.evidence],
  );

  const confidence = prediction.confidence !== null
    && prediction.confidence !== undefined
    && Number.isFinite(Number(prediction.confidence))
    ? Math.round(Number(prediction.confidence) * 100)
    : null;

  const analysisMethod = getAnalysisMethod(prediction.analysis_mode);

  const suggestedPriority =
    prediction.priority_recommendation || prediction.priority;

  const suggestedDepartment =
    prediction.recommended_department_key || prediction.department_key;

  const validNextStatuses = ALLOWED_TRANSITIONS[ticket?.status] || ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_STUDENT', 'RESOLVED', 'CLOSED', 'REOPENED'];

  const handleAssign = async ({ staffId = null, unassign = false } = {}) => {
    setError('');
    setSuccess('');
    setAssigning(true);

    try {
      const updated = await assignStaffTicket(
        ticket.id || ticket.ticket_id,
        {
          staffId: staffId ?? (isAdmin ? selectedStaffId || null : user?.id),
          unassign,
          user,
        },
        token,
      );
      setTicket(updated);
      setNextStatus(updated.status);
      setSelectedStaffId(updated.assigned_staff_id || '');
      setSuccess(
        unassign
          ? 'This request has been returned to the department queue.'
          : updated.assigned_staff_id === user?.id
            ? 'This request has been assigned to you.'
            : `This request has been assigned to ${updated.assigned_staff}.`,
      );
    } catch (actionError) {
      setError(actionError.message || 'Could not update the assignment.');
    } finally {
      setAssigning(false);
    }
  };

  const handleSaveReview = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSavingReview(true);
    try {
      const updated = await updateTicketReviewMetadata(
        ticket.id || ticket.ticket_id,
        {
          priority: overridePriority,
          category: overrideCategory,
          departmentKey: isAdmin ? overrideDeptKey : undefined,
          reason: overrideReason,
        },
        token,
      );
      setTicket(updated);
      setOverrideReason('');
      setSuccess('Ticket classification and routing review saved.');
    } catch (reviewError) {
      setError(reviewError.message || 'Could not update ticket classification.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleSubmitUpdate = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!message.trim()) {
      setError('Add a short note so the team or student can understand what changed.');
      return;
    }

    setSaving(true);

    try {
      const kind = actionType === 'request'
        ? 'request'
        : actionType === 'resolve'
          ? 'resolved'
          : actionType === 'reopen'
            ? 'reopen'
            : actionType === 'close'
              ? 'close'
              : 'update';

      const status = actionType === 'request'
        ? 'WAITING_FOR_STUDENT'
        : actionType === 'resolve'
          ? 'RESOLVED'
          : actionType === 'reopen'
            ? 'REOPENED'
            : actionType === 'close'
              ? 'CLOSED'
              : nextStatus;

      const updated = await saveStaffTicketUpdate(
        ticket.id || ticket.ticket_id,
        { message, kind, status, isInternal, user },
        token,
      );

      setTicket(updated);
      setNextStatus(updated.status);
      setMessage('');
      setIsInternal(false);

      setSuccess(
        isInternal
          ? 'Internal staff note saved (hidden from student).'
          : actionType === 'request'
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
          <Notice kind="error">
            {error}{' '}
            <button type="button" className="text-button" onClick={() => setReloadNonce((n) => n + 1)}>
              Retry
            </button>
          </Notice>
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

      {USE_MOCK_API && !isAdmin && (
        <Notice kind="info">
          Prototype mode: staff actions update the shared student ticket history and in-app notification record in this browser.
        </Notice>
      )}

      {ticket.is_overdue && (
        <Notice kind="error">
          SLA target resolution deadline ({formatDate(ticket.sla_due_at)}) has passed. Prioritize review and student update.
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

          {/* AI Analysis Report */}
          <motion.section
            className="ops-panel ops-ticket-section"
            variants={revealUp}
          >
            <div className="ops-panel__heading">
              <div>
                <p className="eyebrow">AI ANALYSIS REPORT</p>
                <h2>How the concern was analysed</h2>
              </div>
              <motion.span
                className="ops-ai-badge"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3, duration: 0.4 }}
              >
                {hasAIAnalysis ? 'Analysis complete' : 'No analysis data'}
              </motion.span>
            </div>

            {!hasAIAnalysis ? (
              <div className="ops-empty">
                <FileText size={22} />
                <h3>AI analysis is unavailable</h3>
                <p>
                  No saved AI prediction was returned for this request.
                  This may be an older request or one submitted without AI analysis.
                </p>
              </div>
            ) : (
              <>
                {/* Classification */}
                <div>
                  <p className="eyebrow">1. CONCERN CLASSIFICATION</p>
                  <p>
                    The system identified the following category and subcategory
                    from the student's submitted message.
                  </p>
                </div>

                <motion.div
                  className="ops-ai-grid"
                  variants={staggerContainer}
                  initial="hidden"
                  animate="visible"
                >
                  {[
                    {
                      label: 'Detected category',
                      value: prediction.category
                        ? titleCase(prediction.category)
                        : 'Not provided',
                    },
                    {
                      label: 'Detected subcategory',
                      value: prediction.subcategory
                        ? titleCase(prediction.subcategory)
                        : 'Not provided',
                    },
                    {
                      label: 'Recommended priority',
                      value: suggestedPriority
                        ? titleCase(suggestedPriority)
                        : 'Not provided',
                    },
                    {
                      label: 'Recommended department',
                      value: suggestedDepartment
                        ? titleCase(suggestedDepartment)
                        : 'Not provided',
                    },
                  ].map((item) => (
                    <motion.div key={item.label} variants={revealUp}>
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                    </motion.div>
                  ))}
                </motion.div>

                {/* Evidence */}
                <motion.div
                  className="ops-evidence"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3, duration: 0.5 }}
                >
                  <span>2. EVIDENCE FROM THE STUDENT'S MESSAGE</span>

                  {evidence.length > 0 ? (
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
                  ) : (
                    <p>
                      No individual evidence phrases were returned by the analysis.
                    </p>
                  )}
                </motion.div>

                {/* Priority and department explanation */}
                <div>
                  <p className="eyebrow">3. ROUTING AND PRIORITY</p>

                  <div className="ops-ai-grid">
                    <div>
                      <span>Priority recommendation</span>
                      <strong>
                        {suggestedPriority
                          ? titleCase(suggestedPriority)
                          : 'Not provided'}
                      </strong>
                    </div>

                    <div>
                      <span>Department recommendation</span>
                      <strong>
                        {suggestedDepartment
                          ? titleCase(suggestedDepartment)
                          : 'Not provided'}
                      </strong>
                    </div>
                  </div>

                  <p>
                    The system provides a priority recommendation and maps
                    the detected concern to a suggested department.
                    These recommendations are subject to staff review.
                  </p>
                </div>

                {/* Technical analysis information */}
                <div>
                  <p className="eyebrow">4. ANALYSIS INFORMATION</p>

                  <div className="ops-ai-grid">
                    <div>
                      <span>Analysis method</span>
                      <strong>{analysisMethod}</strong>
                    </div>

                    <div>
                      <span>System confidence estimate</span>
                      <strong>
                        {confidence !== null ? `${confidence}%` : 'Not available'}
                      </strong>
                    </div>
                  </div>

                  {prediction.analysis_mode === 'llm' && (
                    <p>
                      The concern was processed using the language-model
                      analysis path.
                    </p>
                  )}

                  {prediction.analysis_mode === 'rule_fallback' && (
                    <p>
                      The language-model analysis was not used successfully.
                      The system used its rule-based fallback instead.
                    </p>
                  )}

                  {prediction.analysis_mode === 'safety_gateway' && (
                    <p>
                      The safety gateway handled this concern through
                      the configured safety-review path.
                    </p>
                  )}
                </div>

                {/* Human review */}
                <div>
                  <p className="eyebrow">5. HUMAN REVIEW</p>

                  <div className="ops-ai-grid">
                    <div>
                      <span>Review requirement</span>
                      <strong>
                        {prediction.requires_human_review === true
                          ? 'Human review required'
                          : prediction.requires_human_review === false
                            ? 'No additional review flag'
                            : 'Not specified'}
                      </strong>
                    </div>
                  </div>

                  {prediction.requires_human_review === true && (
                    <Notice kind="info">
                      This concern has been flagged for human review.
                      Staff should review the original message before taking action.
                    </Notice>
                  )}
                </div>

                <p className="ops-ai-disclaimer">
                  AI-generated classifications and recommendations are intended
                  to assist staff. They do not replace human judgement or
                  constitute a final university decision.
                </p>
              </>
            )}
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

          {/* Staff / Admin assignment, classification review, and status actions */}
          <motion.section
            className="ops-panel ops-action-panel"
            variants={revealUp}
          >
            <div className="ops-panel__heading">
              <div>
                <p className="eyebrow">{isAdmin ? 'ADMINISTRATION & ASSIGNMENT' : 'STAFF ACTION'}</p>
                <h2>{isAdmin ? 'Manage assignment and status' : 'Keep the student informed'}</h2>
              </div>
              <motion.span
                initial={{ rotate: -15, scale: 0.8 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ duration: 0.5 }}
              >
                <ClipboardCheck size={18} />
              </motion.span>
            </div>

            {!isAdmin && unassigned && (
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
                  disabled={assigning}
                  onClick={() => handleAssign({ staffId: user?.id })}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                >
                  {assigning ? 'Assigning...' : 'Assign to me'}
                </motion.button>
              </motion.div>
            )}

            {!USE_MOCK_API && (
              <div className="ops-assign-row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ flex: '1 1 220px' }}>
                  <label className="form-field">
                    <span className="field-label">Assign / reassign staff</span>
                    <select
                      className="text-input"
                      value={selectedStaffId}
                      onChange={(e) => setSelectedStaffId(e.target.value)}
                    >
                      <option value="">Unassigned (department queue)</option>
                      {staffOptions.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name} ({member.open_tickets} open)
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
                  <button
                    type="button"
                    className="button button--outline"
                    disabled={assigning || !selectedStaffId}
                    onClick={() => handleAssign({ staffId: selectedStaffId })}
                  >
                    {assigning ? 'Saving...' : 'Assign selected'}
                  </button>
                  {!unassigned && (
                    <button
                      type="button"
                      className="button button--outline"
                      disabled={assigning}
                      onClick={() => handleAssign({ unassign: true })}
                    >
                      Return to queue
                    </button>
                  )}
                </div>
              </div>
            )}

            {!USE_MOCK_API && (
              <form onSubmit={handleSaveReview} style={{ marginBottom: '1.25rem', paddingBottom: '1.25rem', borderBottom: '1px solid #e7ece6' }}>
                <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>CLASSIFICATION & PRIORITY REVIEW</p>
                <div className="ops-action-fields">
                  <label className="form-field">
                    <span className="field-label">Priority</span>
                    <select
                      className="text-input"
                      value={overridePriority}
                      onChange={(e) => setOverridePriority(e.target.value)}
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>{titleCase(p)}</option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    <span className="field-label">Category</span>
                    <select
                      className="text-input"
                      value={overrideCategory}
                      onChange={(e) => setOverrideCategory(e.target.value)}
                    >
                      {!CONCERN_CATEGORIES.includes(overrideCategory) && overrideCategory && (
                        <option value={overrideCategory}>{overrideCategory}</option>
                      )}
                      {CONCERN_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </label>

                  {isAdmin && departments.length > 0 && (
                    <label className="form-field">
                      <span className="field-label">Department</span>
                      <select
                        className="text-input"
                        value={overrideDeptKey}
                        onChange={(e) => setOverrideDeptKey(e.target.value)}
                      >
                        {departments.map((d) => (
                          <option key={d.key} value={d.key}>{d.name}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    className="text-input"
                    style={{ flex: '1 1 240px' }}
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Optional note explaining why priority/category was adjusted"
                    maxLength={500}
                  />
                  <button type="submit" className="button button--outline" disabled={savingReview}>
                    {savingReview ? 'Saving...' : 'Save classification'}
                  </button>
                </div>
              </form>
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
                    {ticket.status === 'RESOLVED' && <option value="close">Close request</option>}
                    {['RESOLVED', 'CLOSED'].includes(ticket.status) && <option value="reopen">Reopen request</option>}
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
                        {validNextStatuses.map((status) => (
                          <option key={status} value={status}>
                            {titleCase(status)}
                          </option>
                        ))}
                      </select>
                    </motion.label>
                  )}
                </AnimatePresence>
              </div>

              {!USE_MOCK_API && actionType === 'update' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', fontSize: '0.9rem' }}>
                  <input
                    type="checkbox"
                    checked={isInternal}
                    onChange={(e) => setIsInternal(e.target.checked)}
                  />
                  <span>Internal staff-only note (not visible to the student)</span>
                </label>
              )}

              <label className="form-field">
                <span className="field-label">
                  {isInternal
                    ? 'Internal staff note'
                    : actionType === 'request'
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
                  placeholder={isInternal ? 'Write an internal note for staff/admins...' : 'Write a clear, respectful note...'}
                  required
                />
              </label>

              <div className="ops-action-footer">
                <span>
                  <UserRound size={14} />
                  {isInternal
                    ? 'Internal notes remain hidden from the student portal.'
                    : "This update will appear in the student's timeline and notifications."}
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
              ...(ticket.sla_due_at
                ? [{
                    icon: ShieldAlert,
                    label: 'Target SLA',
                    value: `${formatDate(ticket.sla_due_at)}${ticket.is_overdue ? ' (Overdue)' : ''}`,
                  }]
                : []),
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

          {Array.isArray(ticket.assignment_history) && ticket.assignment_history.length > 0 && (
            <motion.section className="ops-panel ops-detail-card" variants={revealUp}>
              <p className="eyebrow">ASSIGNMENT HISTORY</p>
              {ticket.assignment_history.map((entry) => (
                <div key={entry.id} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.2rem' }}>
                  <strong>{entry.assigned_staff_name || 'Unassigned queue'} ({entry.assignment_mode})</strong>
                  <small style={{ color: '#64736d' }}>{entry.reason}</small>
                </div>
              ))}
            </motion.section>
          )}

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
