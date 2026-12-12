import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Building2, CheckCircle2, ClipboardCheck, FileText, MessageSquare, ShieldAlert, UserRound } from 'lucide-react';
import { Link, useParams } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import TicketStatus from '../../components/tickets/TicketStatus';
import TicketTimeline from '../../components/tickets/TicketTimeline';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK_API } from '../../services/config';
import { addDemoTicketUpdate, assignDemoTicket, fetchStaffTicket } from '../../services/staffService';
import { TICKET_STATUSES } from '../../utils/constants';
import { formatDate, titleCase } from '../../utils/format';
import { normalizeRole } from '../../utils/roles';

function assignedName(ticket) {
  if (typeof ticket.assigned_staff === 'string') return ticket.assigned_staff;
  return ticket.assigned_staff?.name || ticket.assignee?.name || ticket.assigned_staff_id || ticket.assignee_id || 'Unassigned';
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
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load this request.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ticketId, user, token]);

  const prediction = ticket?.ai_prediction || ticket?.ai_analysis || ticket?.ai_result || {};
  const evidence = useMemo(() => Array.isArray(prediction.evidence)
    ? prediction.evidence
    : prediction.evidence ? [prediction.evidence] : [], [prediction.evidence]);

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
      const kind = actionType === 'request' ? 'request' : actionType === 'resolve' ? 'resolved' : 'update';
      const status = actionType === 'request' ? 'WAITING_FOR_STUDENT'
        : actionType === 'resolve' ? 'RESOLVED'
          : nextStatus;
      const updated = addDemoTicketUpdate(ticket.id || ticket.ticket_id, { message, kind, status, user });
      setTicket(updated);
      setNextStatus(updated.status);
      setMessage('');
      setSuccess(actionType === 'request' ? 'Information request sent to the student.'
        : actionType === 'resolve' ? 'Request marked as resolved.'
          : 'Request update saved.');
    } catch (actionError) {
      setError(actionError.message || 'Could not save this update.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <><PageHeading eyebrow="REQUEST DETAILS" title="Loading request." description="Retrieving the request and its latest history." /><div className="ops-loading"><span className="button-spinner" /> Loading request...</div></>;
  }
  if (error && !ticket) {
    return <><PageHeading eyebrow="REQUEST DETAILS" title="Request unavailable." description={error} action={<Link to={isAdmin ? '/admin/tickets' : '/staff/tickets'} className="back-link"><ArrowLeft size={15} /> Back to requests</Link>} /><Notice kind="error">{error}</Notice></>;
  }
  if (!ticket) {
    return <><PageHeading eyebrow="REQUEST DETAILS" title="Request not found." description="This request may be outside your department or assigned to another staff member." action={<Link to={isAdmin ? '/admin/tickets' : '/staff/tickets'} className="back-link"><ArrowLeft size={15} /> Back to requests</Link>} /><div className="ops-empty"><ShieldAlert size={22} /><h3>You don't have access to this request.</h3><p>Only requests visible to your role and department can be opened here.</p></div></>;
  }

  const unassigned = !ticket.assigned_staff && !ticket.assigned_staff_id && !ticket.assignee && !ticket.assignee_id;
  const suggestedPriority = prediction.priority_recommendation || prediction.priority;
  const suggestedDepartment = prediction.recommended_department_key || prediction.department_key;

  return (
    <>
      <PageHeading eyebrow={`REQUEST ${ticket.ticket_id || ticket.id}`} title={ticket.title || 'Student support request'} description={ticket.summary || ticket.ai_summary || 'Review the student concern and its support history.'} action={<Link to={isAdmin ? '/admin/tickets' : '/staff/tickets'} className="back-link"><ArrowLeft size={15} /> All requests</Link>} />
      {success && <Notice kind="success"><CheckCircle2 size={15} /> {success}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      {!USE_MOCK_API && !isAdmin && <Notice kind="info">Staff update and assignment endpoints are not available in the current backend contract. The request is shown read-only.</Notice>}
      {USE_MOCK_API && !isAdmin && <Notice kind="info">Prototype mode: staff actions update the shared student ticket history and in-app notification record in this browser.</Notice>}
      {isAdmin && <Notice kind="info">Administrator view is read-only. Staff workflow actions are restricted to the assigned team.</Notice>}

      <div className="ops-ticket-layout">
        <div className="ops-ticket-main">
          <section className="ops-ticket-status">
            <div><p className="eyebrow">CURRENT STATUS</p><TicketStatus status={ticket.status} /></div>
            <div className="ops-ticket-status__meta"><span>Priority <strong>{titleCase(ticket.priority || 'Medium')}</strong></span><span>Submitted <strong>{formatDate(ticket.created_at)}</strong></span></div>
          </section>

          <section className="ops-panel ops-ticket-section">
            <div className="ops-panel__heading"><div><p className="eyebrow">STUDENT MESSAGE</p><h2>What the student shared</h2></div><MessageSquare size={18} /></div>
            <p className="ops-student-message">{ticket.description || ticket.summary || 'No description was included.'}</p>
            {(ticket.ai_summary || prediction.summary) && <div className="ops-ai-summary"><p className="eyebrow">AI-GENERATED SUMMARY</p><p>{ticket.ai_summary || prediction.summary}</p></div>}
          </section>

          <section className="ops-panel ops-ticket-section">
            <div className="ops-panel__heading"><div><p className="eyebrow">AI CONTEXT</p><h2>Classification and evidence</h2></div><span className="ops-ai-badge">Recommendation</span></div>
            <div className="ops-ai-grid">
              <div><span>Suggested category</span><strong>{titleCase(prediction.category || ticket.category || 'General')}</strong></div>
              <div><span>Suggested subcategory</span><strong>{titleCase(prediction.subcategory || ticket.subcategory || 'Not specified')}</strong></div>
              <div><span>Suggested priority</span><strong>{titleCase(suggestedPriority || ticket.priority || 'Not specified')}</strong></div>
              <div><span>Suggested department</span><strong>{titleCase(suggestedDepartment || ticket.department || 'Not specified')}</strong></div>
            </div>
            {evidence.length > 0 && <div className="ops-evidence"><span>Evidence from the student's message</span><div>{evidence.map((phrase, index) => <q key={`${phrase}-${index}`}>{phrase}</q>)}</div></div>}
            <p className="ops-ai-disclaimer">AI suggestions support staff review and are not a final university decision.</p>
          </section>

          {ticket.resolution && <section className="ops-resolution"><CheckCircle2 size={18} /><div><p className="eyebrow">RESOLUTION NOTE</p><p>{ticket.resolution}</p></div></section>}

          <section className="ops-panel ops-ticket-section">
            <div className="ops-panel__heading"><div><p className="eyebrow">ACTIVITY</p><h2>Request history</h2></div></div>
            <TicketTimeline updates={ticket.updates || ticket.history || []} />
          </section>

          {!isAdmin && USE_MOCK_API && (
            <section className="ops-panel ops-action-panel">
              <div className="ops-panel__heading"><div><p className="eyebrow">STAFF ACTION</p><h2>Keep the student informed</h2></div><ClipboardCheck size={18} /></div>
              {unassigned && <div className="ops-assign-row"><span><strong>Not assigned yet</strong><small>Assign this department request to your account to begin.</small></span><button type="button" className="button button--outline" onClick={handleAssign}>Assign to me</button></div>}
              <form onSubmit={handleSubmitUpdate}>
                <div className="ops-action-fields">
                  <label className="form-field"><span className="field-label">Action</span><select className="text-input" value={actionType} onChange={(event) => setActionType(event.target.value)}><option value="update">Post an update</option><option value="request">Request more information</option><option value="resolve">Resolve this request</option></select></label>
                  {actionType === 'update' && <label className="form-field"><span className="field-label">Status</span><select className="text-input" value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}>{TICKET_STATUSES.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}</select></label>}
                </div>
                <label className="form-field"><span className="field-label">{actionType === 'request' ? 'What information is needed?' : actionType === 'resolve' ? 'Resolution summary' : 'Message for the student'}</span><textarea className="text-input ops-action-message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1500} rows={4} placeholder="Write a clear, respectful note..." required /></label>
                <div className="ops-action-footer"><span><UserRound size={14} /> This update will appear in the student's timeline and notifications.</span><button type="submit" className="button button--primary" disabled={saving}>{saving ? <span className="button-spinner" /> : 'Save update'}</button></div>
              </form>
            </section>
          )}
        </div>

        <aside className="ops-ticket-aside">
          <section className="ops-panel ops-detail-card">
            <p className="eyebrow">REQUEST DETAILS</p>
            <div><span><FileText size={15} /> Request ID</span><strong>{ticket.ticket_id || ticket.id}</strong></div>
            <div><span><Building2 size={15} /> Department</span><strong>{ticket.department || titleCase(ticket.department_key || 'Unassigned')}</strong></div>
            <div><span><UserRound size={15} /> Assigned to</span><strong>{assignedName(ticket)}</strong></div>
            <div><span><ClipboardCheck size={15} /> Category</span><strong>{titleCase(ticket.category || 'General')}</strong></div>
          </section>
          <div className="ops-private-note"><ShieldAlert size={17} /><div><strong>Handle with care</strong><p>Keep replies factual, respectful, and limited to information needed to support this student.</p></div></div>
        </aside>
      </div>
    </>
  );
}
