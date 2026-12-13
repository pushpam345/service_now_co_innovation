
import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  FileCheck2,
  Info,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAppData } from '../../context/AppDataContext';
import { titleCase } from '../../utils/format';

const revealUp = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  },
};

const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.1,
    },
  },
};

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
  const urgentHelpRequired = Boolean(result?.urgent_help_required);
  const emergencyResources = result?.emergency_resources || {
    notice:
      'CampusFlow is a support navigation tool, not an emergency or clinical service. If you are in immediate danger or worried you might hurt yourself or someone else, please reach immediate human help right now.',
    contacts: [
      {
        label: 'Campus Emergency / Security (Demo)',
        action: 'Call Campus 24/7 Duty Desk: +1-555-0100 (Demo)',
        available: '24/7',
      },
      {
        label: 'National Crisis Lifeline',
        action: 'Call or text 988 (US/Canada) or local emergency services (911 / 112 / 999)',
        available: '24/7',
      },
      {
        label: 'On-Call Student Support Officer (Demo)',
        action: 'Walk into Student Wellbeing Centre or request immediate human callback',
        available: 'Same-day urgent response',
      },
    ],
  };

  const analysisMethod = {
    llm: 'Gemini AI',
    rule_fallback: 'Rule-based fallback',
    safety_gateway: 'Safety review',
  }[result?.analysis_mode] || 'Analysis engine';

  const selectedLabel = useMemo(
    () => selectedCount === 1 ? '1 concern selected' : `${selectedCount} concerns selected`,
    [selectedCount],
  );

  const toggleConcern = (id) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const handleConfirm = async () => {
    setError('');

    if (!selectedIds.length) {
      return setError('Select at least one concern to continue.');
    }

    if (result?.requires_clarification && clarification.trim().length < 8) {
      return setError('Please add a little more context before continuing.');
    }

    setSaving(true);

    try {
      const created = await confirmTickets(selectedIds, clarification);
      navigate('/app/tickets', {
        replace: true,
        state: {
          createdIds: created.map((item) => item.ticket_id),
          fromConfirmation: true,
        },
      });
    } catch (err) {
      setError(err.message || 'Your requests could not be created. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!pendingAnalysis) {
    return (
      <>
        <PageHeading
          eyebrow="REVIEW STEP"
          title="Nothing waiting for review."
          description="Start by sharing a concern. Your review will appear here before any ticket is created."
        />

        <motion.div
          className="empty-panel empty-panel--large"
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.span
            className="empty-panel__icon"
            initial={{ scale: 0.7, rotate: -15 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.2, duration: 0.6, ease: 'backOut' }}
          >
            <FileCheck2 size={23} />
          </motion.span>
          <h3>Your review space is ready.</h3>
          <p>
            Once you submit a concern, CampusFlow will organise the information
            here so you can check it.
          </p>
          <Link to="/app/submit" className="button button--primary">
            Share a concern <ArrowRight size={16} />
          </Link>
        </motion.div>
      </>
    );
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        <PageHeading
          eyebrow="AI ANALYSIS · STEP 02"
          title="Your analysis is ready."
          description="CampusFlow has analysed your message, identified your concerns and prepared recommendations. Review the findings before submitting your requests."
          action={
            <Link to="/app/submit" className="back-link">
              <ArrowLeft size={15} /> Edit message
            </Link>
          }
        />
      </motion.div>

      <AnimatePresence>
        {isDemo && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -8 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.45 }}
          >
            <Notice kind="info" className="demo-notice">
              Prototype analysis: these recommendations are simulated for the demo
              and are not a real AI or university decision.
            </Notice>
          </motion.div>
        )}
      </AnimatePresence>

      {urgentHelpRequired && (
        <motion.section
          className="urgent-safety-card"
          role="alert"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="urgent-safety-card__head">
            <span className="urgent-safety-card__icon">
              <ShieldAlert size={20} />
            </span>
            <div>
              <p className="eyebrow">IMMEDIATE HUMAN SUPPORT</p>
              <h2>You do not have to go through this alone.</h2>
            </div>
          </div>
          <p className="urgent-safety-card__notice">{emergencyResources.notice}</p>
          <div className="urgent-safety-contacts">
            {(emergencyResources.contacts || []).map((contact) => (
              <div className="urgent-safety-contact" key={contact.label}>
                <div className="urgent-safety-contact__title">
                  <PhoneCall size={15} />
                  <strong>{contact.label}</strong>
                  <span>{contact.available}</span>
                </div>
                <p>{contact.action}</p>
              </div>
            ))}
          </div>
        </motion.section>
      )}

      <div className="review-layout">
        <section className="review-main">
          {/* AI Analysis Summary */}
          <motion.div
            className="review-summary-card"
            initial={{ opacity: 0, y: 30, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{
              duration: 0.85,
              delay: 0.12,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <div className="review-summary-card__top">
              <motion.span
                className="review-ai-mark"
                initial={{ rotate: -25, scale: 0.6 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{
                  delay: 0.4,
                  duration: 0.65,
                  ease: 'backOut',
                }}
              >
                <Sparkles size={17} />
              </motion.span>

              <div>
                <p className="eyebrow">AI-GENERATED ANALYSIS SUMMARY</p>
                <span className="review-subtitle">
                  Key insights extracted from your message
                </span>
              </div>

              <span className="review-ready">
                <CheckCircle2 size={14} /> Ready to review
              </span>
            </div>

            <motion.p
              className="review-summary-text"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45, duration: 0.65 }}
            >
              “{result.summary}”
            </motion.p>

            <div className="review-summary-meta">
              <span><Sparkles size={14} /> {analysisMethod}</span>
              <span><ShieldCheck size={14} /> You remain in control</span>
            </div>
          </motion.div>

          {/* AI Detection Results */}
          <motion.div
            className="section-heading section-heading--review"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.65 }}
          >
            <div>
              <p className="eyebrow">AI DETECTION RESULTS</p>
              <h2>
                {concerns.length} {concerns.length === 1 ? 'concern' : 'concerns'} detected
              </h2>
              <p className="section-subcopy">
                The analysis identified these areas from your message. Review the
                extracted evidence, suggested priority and recommended department.
                Select the concerns you'd like to submit.
              </p>
            </div>

            <button
              type="button"
              className="text-button"
              onClick={() =>
                setSelectedIds(
                  allSelected ? [] : concerns.map((item) => item.id),
                )
              }
            >
              {allSelected ? 'Clear selection' : 'Select all'}
            </button>
          </motion.div>

          {/* Individual concerns */}
          <motion.div
            className="concern-review-list"
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
          >
            {concerns.map((concern, index) => {
              const selected = selectedIds.includes(concern.id);

              return (
                <motion.article
                  className={`concern-review-card ${selected ? 'is-selected' : ''}`}
                  key={concern.id}
                  variants={revealUp}
                  layout
                  whileHover={{
                    y: -3,
                    transition: { duration: 0.25 },
                  }}
                >
                  <button
                    type="button"
                    className="concern-select"
                    onClick={() => toggleConcern(concern.id)}
                    aria-pressed={selected}
                    aria-label={`${selected ? 'Remove' : 'Select'} ${titleCase(concern.category)} concern`}
                  >
                    <motion.span
                      className="custom-check"
                      animate={{
                        scale: selected ? [1, 1.15, 1] : 1,
                      }}
                      transition={{ duration: 0.3 }}
                    >
                      {selected && <Check size={14} />}
                    </motion.span>
                  </button>

                  <div className="concern-review-card__body">
                    <div className="concern-card-top">
                      <motion.span
                        className="concern-number"
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2 + index * 0.12 }}
                      >
                        0{index + 1}
                      </motion.span>

                      <span className="category-label">
                        {titleCase(concern.category)}
                      </span>

                      {concern.requires_human_review && (
                        <span className="human-review-tag">
                          <Users size={12} /> Human review
                        </span>
                      )}
                    </div>

                    <h3>{titleCase(concern.subcategory || 'General support').replace(/\s+/g, ' ')}</h3>

                    <div className="concern-detail-grid">
                      <div>
                        <span className="detail-label">Suggested priority</span>
                        <strong
                          className={`priority-badge priority-badge--${(concern.priority_recommendation || 'medium').toLowerCase()}`}
                        >
                          <i /> {titleCase(concern.priority_recommendation || 'medium')}
                        </strong>
                      </div>

                      <div>
                        <span className="detail-label">Suggested team</span>
                        <strong>
                          {titleCase(
                            (concern.recommended_department_key || 'student_support')
                              .replace(/_/g, ' '),
                          )}
                        </strong>
                      </div>

                      <div>
                        <span className="detail-label">Match confidence</span>
                        <strong>
                          {Math.round((concern.confidence || 0) * 100)}%
                        </strong>
                      </div>
                    </div>

                    {concern.evidence?.length > 0 && (
                      <motion.div
                        className="evidence-row"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.35 + index * 0.12 }}
                      >
                        <span>Extracted evidence from your message</span>
                        {concern.evidence.map((phrase) => (
                          <q key={phrase}>{phrase}</q>
                        ))}
                      </motion.div>
                    )}

                    {concern.requires_human_review && (
                      <div className="human-review-note">
                        <Info size={14} />
                        This area should be reviewed by an authorised person.
                        The suggestion is not a final decision.
                      </div>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </motion.div>

          {/* Clarification */}
          <AnimatePresence>
            {result.requires_clarification && (
              <motion.div
                className="clarification-panel"
                initial={{ opacity: 0, y: 20, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: 12, height: 0 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                <motion.div
                  className="clarification-panel__icon"
                  initial={{ rotate: -20, scale: 0.7 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ delay: 0.2, duration: 0.5, ease: 'backOut' }}
                >
                  <CircleHelp size={18} />
                </motion.div>

                <div>
                  <p className="eyebrow">ONE MORE DETAIL</p>
                  <h3>
                    {result.clarification_question || 'Could you share a little more detail?'}
                  </h3>
                  <p>
                    A little context helps the right team understand what you need.
                  </p>
                  <textarea
                    className="text-input clarification-input"
                    rows={3}
                    value={clarification}
                    onChange={(event) => setClarification(event.target.value)}
                    maxLength={700}
                    placeholder="Add any detail you'd like the support team to know..."
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Notice kind="error">{error}</Notice>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Confirmation actions */}
          <motion.div
            className="review-actions"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.65 }}
          >
            <Link to="/app/submit" className="button button--ghost">
              Go back
            </Link>

            <div>
              <motion.span
                className="selected-count"
                key={selectedCount}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
              >
                {selectedLabel}
              </motion.span>

              <motion.button
                type="button"
                className="button button--primary"
                onClick={handleConfirm}
                disabled={saving || !selectedCount}
                whileHover={!saving && selectedCount ? { y: -2 } : {}}
                whileTap={!saving && selectedCount ? { scale: 0.97 } : {}}
              >
                {saving ? (
                  <>
                    <span className="button-spinner" /> Creating requests
                  </>
                ) : (
                  <>
                    Confirm and create {selectedCount || ''}{' '}
                    {selectedCount === 1 ? 'ticket' : 'tickets'}
                    <ArrowRight size={17} />
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        </section>

        {/* Right-side assurance */}
        <motion.aside
          className="review-aside"
          initial={{ opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{
            duration: 0.8,
            delay: 0.4,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <motion.div
            className="review-assurance"
            whileHover={{ y: -3 }}
            transition={{ duration: 0.25 }}
          >
            <motion.span
              className="assurance-icon"
              initial={{ scale: 0.7, rotate: -15 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.7, duration: 0.6, ease: 'backOut' }}
            >
              <ShieldCheck size={21} />
            </motion.span>

            <p className="eyebrow">YOUR CHOICE MATTERS</p>
            <h3>Nothing moves forward without you.</h3>
            <p>
              These are suggestions to help organise your message. You can
              unselect anything that doesn't fit.
            </p>

            <motion.div
              className="assurance-seal"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.9, duration: 0.45 }}
            >
              <Check size={14} /> Student-confirmed
            </motion.div>
          </motion.div>

          <motion.div
            className="review-how"
            initial="hidden"
            animate="visible"
            variants={staggerContainer}
          >
            <motion.p className="eyebrow" variants={revealUp}>
              HOW THE AI ANALYSIS WORKS
            </motion.p>

            {[
              {
                number: '01',
                title: 'Concern detection',
                description: 'The analysis identifies separate support needs.',
              },
              {
                number: '02',
                title: 'Evidence & recommendations',
                description: 'Relevant phrases, priority and departments are identified.',
              },
              {
                number: '03',
                title: 'Human confirmation',
                description: 'You review and approve requests before submission.',
              },
            ].map((step) => (
              <motion.div
                key={step.number}
                variants={revealUp}
                className="review-how__step"
              >
                <span>{step.number}</span>
                <p>
                  <strong>{step.title}</strong>
                  <small>{step.description}</small>
                </p>
              </motion.div>
            ))}
          </motion.div>
        </motion.aside>
      </div>
    </>
  );
}
