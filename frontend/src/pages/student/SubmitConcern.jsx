
import { useState, useRef } from 'react';
import {
  ArrowRight,
  FileText,
  Lightbulb,
  LockKeyhole,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
} from 'motion/react';

import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAppData } from '../../context/AppDataContext';
import { USE_MOCK_API } from '../../services/config';

const examples = [
  'I have not received my scholarship and my exam registration is blocked.',
  'I am having trouble getting a room change in the hostel.',
  'I need guidance about internship and placement opportunities.',
];

const exampleLabels = [
  'Two concerns',
  'Hostel support',
  'Career guidance',
];

const processSteps = [
  {
    title: 'We organise',
    description: 'Your message is reviewed for separate concerns.',
  },
  {
    title: 'You confirm',
    description: 'Nothing becomes a ticket until you approve it.',
  },
  {
    title: 'You follow along',
    description: 'Track updates from your requests page.',
  },
];

export default function SubmitConcern() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { runAnalysis } = useAppData();
  const navigate = useNavigate();

  const processRef = useRef(null);

  // Scroll-linked progress for the process timeline
  const { scrollYProgress } = useScroll({
    target: processRef,
    offset: ['start 85%', 'end 45%'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 25,
    mass: 0.5,
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const trimmed = message.trim();

    if (trimmed.length < 12) {
      return setError(
        'Add a little more detail so we can understand what is happening.'
      );
    }

    if (trimmed.length > 2000) {
      return setError('Please keep your message under 2,000 characters.');
    }

    setLoading(true);

    try {
      await runAnalysis(trimmed);
      navigate('/app/analysis');
    } catch (err) {
      setError(
        err.message || 'We could not review this concern. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Editorial heading reveal */}
      <motion.div
        initial={{ clipPath: 'inset(0 100% 0 0)' }}
        animate={{ clipPath: 'inset(0 0% 0 0)' }}
        transition={{
          duration: 1.1,
          ease: [0.76, 0, 0.24, 1],
        }}
      >
        <PageHeading
          eyebrow="START WITH YOUR STORY"
          title="What's happening?"
          description="You don't need to pick a department or find the perfect words. Just tell us what's going on."
        />
      </motion.div>

      <div className="submission-layout">
        <section className="submission-main">

          {/* Form revealed like a sheet of paper */}
          <motion.div
            className="form-panel"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            transition={{
              duration: 1.15,
              delay: 0.2,
              ease: [0.76, 0, 0.24, 1],
            }}
          >
            <div className="form-panel__intro">
              <span className="form-step">
                01 <i /> YOUR CONCERN
              </span>

              <span className="privacy-note">
                <LockKeyhole size={14} /> {USE_MOCK_API ? 'Local demo workspace' : 'Protected student intake'}
              </span>
            </div>

            <h2>Start wherever you are.</h2>

            <p className="form-intro-copy">
              What happened? How is it affecting you? What kind of help would
              make a difference? Share as much or as little as you feel
              comfortable with.
            </p>

            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, height: 0, y: -8 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -8 }}
                  transition={{ duration: 0.3 }}
                >
                  <Notice kind="error">{error}</Notice>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleSubmit}>
              <label className="sr-only" htmlFor="concern-message">
                Describe your concern
              </label>

              {/* Animated writing surface */}
              <motion.div
                className="textarea-wrap"
                animate={{
                  boxShadow: message
                    ? '0 8px 30px rgba(15, 45, 74, 0.09)'
                    : '0 0px 0px rgba(15, 45, 74, 0)',
                }}
                transition={{ duration: 0.4 }}
              >
                <motion.textarea
                  id="concern-message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  maxLength={2000}
                  placeholder="For example: I've been trying to complete my exam registration, but the portal says my account is blocked..."
                  rows={8}
                  required
                  whileFocus={{
                    borderColor: '#7A8F7E',
                    transition: { duration: 0.25 },
                  }}
                />

                <div className="textarea-footer">
                  <span>
                    <FileText size={14} />
                    Your words are enough to get started.
                  </span>

                  <span
                    className={
                      message.length > 1850
                        ? 'char-count char-count--near'
                        : 'char-count'
                    }
                  >
                    {message.length.toLocaleString('en-IN')} / 2,000
                  </span>
                </div>
              </motion.div>

              {/* Example prompts */}
              <div className="example-prompts">
                <span className="example-prompts__label">
                  <Lightbulb size={14} /> Need a starting point?
                </span>

                {examples.map((example, index) => (
                  <motion.button
                    type="button"
                    key={example}
                    onClick={() => setMessage(example)}
                    className="example-chip"
                    whileHover={{
                      y: -3,
                      backgroundColor: '#E8EDE7',
                      transition: { duration: 0.2 },
                    }}
                    whileTap={{ scale: 0.96 }}
                  >
                    {exampleLabels[index]}
                  </motion.button>
                ))}
              </div>

              <div className="submit-actions">
                <span className="submit-reassurance">
                  <span className="reassurance-dot" />
                  You can review everything before a ticket is created.
                </span>

                <motion.button
                  className="button button--primary"
                  type="submit"
                  disabled={loading || !message.trim()}
                  whileHover={
                    !loading && message.trim()
                      ? { x: 4 }
                      : {}
                  }
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.2 }}
                >
                  {loading ? (
                    <>
                      <span className="button-spinner" />
                      Preparing review
                    </>
                  ) : (
                    <>
                      Review my concern <ArrowRight size={17} />
                    </>
                  )}
                </motion.button>
              </div>
            </form>
          </motion.div>

          {/* Footnote reveal */}
          <motion.div
            className="submission-footnote"
            initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
            whileInView={{
              opacity: 1,
              clipPath: 'inset(0 0% 0 0)',
            }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{
              duration: 0.8,
              ease: [0.76, 0, 0.24, 1],
            }}
          >
            <Sparkles size={16} />
            <span>
              CampusFlow may suggest a category and support team.{' '}
              <strong>You decide</strong> whether to confirm and create a
              request.
            </span>
          </motion.div>
        </section>

        <aside className="submission-aside">

          {/* Side note paper reveal */}
          <motion.div
            className="aside-note-card"
            initial={{
              opacity: 0,
              clipPath: 'inset(0 0 100% 0)',
            }}
            whileInView={{
              opacity: 1,
              clipPath: 'inset(0 0 0% 0)',
            }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
              duration: 1,
              ease: [0.76, 0, 0.24, 1],
            }}
          >
            <span className="aside-note-icon">
              <Lightbulb size={19} />
            </span>

            <p className="eyebrow">A SMALL NOTE</p>

            <h3>There is no wrong way to ask for help.</h3>

            <p>
              Use everyday language. Mention what you have already tried, any
              important dates, or what you need next. You can add context after
              the first review too.
            </p>
          </motion.div>

          {/* Scroll-linked process timeline */}
          <div className="process-mini" ref={processRef}>
            <p className="eyebrow">WHAT HAPPENS NEXT</p>

            <div className="process-mini__timeline">
              {/* Track */}
              <div className="process-mini__track" />

              {/* Scroll progress */}
              <motion.div
                className="process-mini__progress"
                style={{ scaleY: smoothProgress }}
              />

              {processSteps.map((step, index) => (
                <motion.div
                  className="process-mini__step"
                  key={step.title}
                  initial={{ opacity: 0.35, x: 12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.7 }}
                  transition={{
                    duration: 0.65,
                    delay: index * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <motion.span
                    whileInView={{
                      backgroundColor: '#0F2D4A',
                      color: '#F8F6F1',
                      borderColor: '#0F2D4A',
                    }}
                    viewport={{ once: true, amount: 0.8 }}
                    transition={{ duration: 0.4 }}
                  >
                    {index + 1}
                  </motion.span>

                  <p>
                    <strong>{step.title}</strong>
                    <small>{step.description}</small>
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
