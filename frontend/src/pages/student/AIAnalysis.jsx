import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CircleHelp, Clock3, FileCheck2, Info, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAppData } from '../../context/AppDataContext';
import { titleCase } from '../../utils/format';

export default function AIAnalysis() {
  const { pendingAnalysis, confirmTickets } = useAppData();
  const navigate = useNavigate();
  const [selectedIds, setSelectedIds] = useState(
    () => pendingAnalysis?.result?.concerns?.map((item) => item.id) || [],
  );
  const [clarification, setClarification] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const concerns = pendingAnalysis?.result?.concerns || [];
  const selectedCount = selectedIds.length;
  const allSelected = selectedCount === concerns.length && concerns.length > 0;
  const result = pendingAnalysis?.result;
  const isDemo = result?.demo_mode === true;

  const selectedLabel = useMemo(() => selectedCount === 1 ? '1 concern selected' : `${selectedCount} concerns selected`, [selectedCount]);

  const toggleConcern = (id) => {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  const handleConfirm = async () => {
    setError('');
    if (!selectedIds.length) return setError('Select at least one concern to continue.');
    if (result?.requires_clarification && clarification.trim().length < 8) {
      return setError('Please add a little more context before continuing.');
    }
    setSaving(true);
    try {
      const created = await confirmTickets(selectedIds, clarification);
      navigate('/app/tickets', { replace: true, state: { createdIds: created.map((item) => item.ticket_id), fromConfirmation: true } });
    } catch (err) {
      setError(err.message || 'Your requests could not be created. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!pendingAnalysis) {
    return (
      <>
        <PageHeading eyebrow="REVIEW STEP" title="Nothing waiting for review." description="Start by sharing a concern. Your review will appear here before any ticket is created." />
        <div className="empty-panel empty-panel--large"><span className="empty-panel__icon"><FileCheck2 size={23} /></span><h3>Your review space is ready.</h3><p>Once you submit a concern, UniCare will organise the information here so you can check it.</p><Link to="/app/submit" className="button button--primary">Share a concern <ArrowRight size={16} /></Link></div>
      </>
    );
  }

  return (
    <>
      <PageHeading eyebrow="STEP 02 · YOUR REVIEW" title="Does this look right?" description="We've organised what you shared. Take a moment to review the suggestions before anything is sent for support." action={<Link to="/app/submit" className="back-link"><ArrowLeft size={15} /> Edit message</Link>} />
      {isDemo && <Notice kind="info" className="demo-notice">Prototype analysis: these recommendations are simulated for the demo and are not a real AI or university decision.</Notice>}

      <div className="review-layout">
        <section className="review-main">
          <div className="review-summary-card">
            <div className="review-summary-card__top"><span className="review-ai-mark"><Sparkles size={17} /></span><div><p className="eyebrow">YOUR MESSAGE, SUMMARISED</p><span className="review-subtitle">A starting point for the support team</span></div><span className="review-ready"><CheckCircle2 size={14} /> Ready to review</span></div>
            <p className="review-summary-text">“{result.summary}”</p>
            <div className="review-summary-meta"><span><Clock3 size={14} /> Submitted just now</span><span><ShieldCheck size={14} /> You remain in control</span></div>
          </div>

          <div className="section-heading section-heading--review"><div><p className="eyebrow">SUGGESTED CONCERNS</p><h2>{concerns.length} {concerns.length === 1 ? 'area' : 'areas'} identified</h2><p className="section-subcopy">Select the concerns you'd like to send as requests. Each selected concern becomes its own ticket.</p></div><button type="button" className="text-button" onClick={() => setSelectedIds(allSelected ? [] : concerns.map((item) => item.id))}>{allSelected ? 'Clear selection' : 'Select all'}</button></div>

          <div className="concern-review-list">
            {concerns.map((concern, index) => {
              const selected = selectedIds.includes(concern.id);
              return (
                <article className={`concern-review-card ${selected ? 'is-selected' : ''}`} key={concern.id}>
                  <button type="button" className="concern-select" onClick={() => toggleConcern(concern.id)} aria-pressed={selected} aria-label={`${selected ? 'Remove' : 'Select'} ${titleCase(concern.category)} concern`}>
                    <span className="custom-check">{selected && <Check size={14} />}</span>
                  </button>
                  <div className="concern-review-card__body">
                    <div className="concern-card-top"><span className="concern-number">0{index + 1}</span><span className="category-label">{titleCase(concern.category)}</span>{concern.requires_human_review && <span className="human-review-tag"><Users size={12} /> Human review</span>}</div>
                    <h3>{titleCase(concern.subcategory || 'General support').replace(/\s+/g, ' ')}</h3>
                    <div className="concern-detail-grid">
                      <div><span className="detail-label">Suggested priority</span><strong className={`priority-badge priority-badge--${(concern.priority_recommendation || 'medium').toLowerCase()}`}><i /> {titleCase(concern.priority_recommendation || 'medium')}</strong></div>
                      <div><span className="detail-label">Suggested team</span><strong>{titleCase((concern.recommended_department_key || 'student_support').replace(/_/g, ' '))}</strong></div>
                      <div><span className="detail-label">Match confidence</span><strong>{Math.round((concern.confidence || 0) * 100)}%</strong></div>
                    </div>
                    {concern.evidence?.length > 0 && <div className="evidence-row"><span>From your message</span>{concern.evidence.map((phrase) => <q key={phrase}>{phrase}</q>)}</div>}
                    {concern.requires_human_review && <div className="human-review-note"><Info size={14} /> This area should be reviewed by an authorised person. The suggestion is not a final decision.</div>}
                  </div>
                </article>
              );
            })}
          </div>

          {result.requires_clarification && <div className="clarification-panel"><div className="clarification-panel__icon"><CircleHelp size={18} /></div><div><p className="eyebrow">ONE MORE DETAIL</p><h3>{result.clarification_question || 'Could you share a little more detail?'}</h3><p>A little context helps the right team understand what you need.</p><textarea className="text-input clarification-input" rows={3} value={clarification} onChange={(event) => setClarification(event.target.value)} maxLength={700} placeholder="Add any detail you'd like the support team to know..." /></div></div>}

          {error && <Notice kind="error">{error}</Notice>}
          <div className="review-actions"><Link to="/app/submit" className="button button--ghost">Go back</Link><div><span className="selected-count">{selectedLabel}</span><button type="button" className="button button--primary" onClick={handleConfirm} disabled={saving || !selectedCount}>{saving ? <><span className="button-spinner" /> Creating requests</> : <>Confirm and create {selectedCount || ''} {selectedCount === 1 ? 'ticket' : 'tickets'} <ArrowRight size={17} /></>}</button></div></div>
        </section>

        <aside className="review-aside">
          <div className="review-assurance"><span className="assurance-icon"><ShieldCheck size={21} /></span><p className="eyebrow">YOUR CHOICE MATTERS</p><h3>Nothing moves forward without you.</h3><p>These are suggestions to help organise your message. You can unselect anything that doesn't fit.</p><div className="assurance-seal"><Check size={14} /> Student-confirmed</div></div>
          <div className="review-how"><p className="eyebrow">AFTER YOU CONFIRM</p><div><span>01</span><p><strong>Separate requests</strong><small>Independent concerns are tracked separately.</small></p></div><div><span>02</span><p><strong>Support routing</strong><small>The suggested team receives the request.</small></p></div><div><span>03</span><p><strong>Progress updates</strong><small>Follow the request from My requests.</small></p></div></div>
        </aside>
      </div>
    </>
  );
}
