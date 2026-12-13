
import { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight, ArrowUpRight, BookOpen, Briefcase, Compass,
  HeartHandshake, MessageCircle, Plus, Sparkles, Wallet,
} from 'lucide-react';
import { Link } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import TicketCard from '../../components/tickets/TicketCard';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';

const pageVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.12,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 25, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
};

function StatCard({ label, value, note, icon: Icon, tone }) {
  return (
    <motion.div
      className={`stat-card stat-card--${tone}`}
      variants={cardVariants}
      whileHover={{ y: -6, scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 300, damping: 18 }}
    >
      <div className="stat-card__top">
        <span>{label}</span>
        <span className="stat-card__icon"><Icon size={18} /></span>
      </div>
      <strong>{value}</strong>
      <small>{note}</small>
    </motion.div>
  );
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const { tickets, ticketsLoading, ticketsError, refreshTickets, notifications, unreadCount } = useAppData();

  const stats = useMemo(() => ({
    total: tickets.length,
    active: tickets.filter((ticket) => !['RESOLVED', 'CLOSED'].includes(ticket.status)).length,
    resolved: tickets.filter((ticket) => ticket.status === 'RESOLVED' || ticket.status === 'CLOSED').length,
  }), [tickets]);

  const recent = useMemo(
    () => [...tickets]
      .sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at))
      .slice(0, 3),
    [tickets]
  );

  const firstName = user?.name?.split(' ')[0] || 'there';
  const latestNotification = notifications.find((item) => !item.read);

  return (
    <motion.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <PageHeading
          eyebrow="YOUR AI-POWERED STUDENT SPACE"
          title={`Good to see you, ${firstName}.`}
          description="Share what's happening in your own words. Our AI helps identify your concerns and guide them towards the right support."
        />
      </motion.div>

      {ticketsError && (
        <Notice kind="error">
          {ticketsError}{' '}
          <button type="button" className="text-button" onClick={refreshTickets}>
            Retry
          </button>
        </Notice>
      )}

      {ticketsLoading && !tickets.length && (
        <div className="loading-strip">
          <span className="button-spinner" />
          Loading your support overview…
        </div>
      )}

      {/* AI-powered dashboard hero */}
      <motion.section className="dashboard-hero" variants={itemVariants}>
        <motion.div
          className="dashboard-hero__copy"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: { staggerChildren: 0.16, delayChildren: 0.15 },
            },
          }}
        >
          <motion.span
            className="hero-overline"
            variants={{
              hidden: { opacity: 0, y: 15 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.6 }}
          >
            <span className="hero-spark">✳</span> AI-POWERED STUDENT SUPPORT
          </motion.span>

          <motion.h2
            variants={{
              hidden: { opacity: 0, y: 25 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            One message.<br />Multiple concerns.<br />The right support.
          </motion.h2>

          <motion.p
            variants={{
              hidden: { opacity: 0, y: 20 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.65 }}
          >
            Our AI analyses your message, detects separate concerns,
            extracts relevant evidence and recommends the right
            departments and priorities. You review every suggestion
            before submitting.
          </motion.p>

          <motion.div
            variants={{
              hidden: { opacity: 0, y: 18, scale: 0.96 },
              visible: { opacity: 1, y: 0, scale: 1 },
            }}
            transition={{ type: 'spring', stiffness: 180, damping: 16 }}
          >
            <Link to="/app/submit" className="button button--light">
              <Sparkles size={17} /> Analyse a concern <ArrowRight size={17} />
            </Link>
          </motion.div>

          <motion.span
            className="hero-footnote"
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1 },
            }}
            transition={{ duration: 0.8 }}
          >
            <ShieldCheckMini /> AI-assisted recommendations. You stay in control.
          </motion.span>
        </motion.div>

        <motion.div
          className="dashboard-hero__art"
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.75, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: 1.1, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Ambient glow */}
          <motion.div
            style={{
              position: 'absolute',
              width: '65%',
              height: '65%',
              borderRadius: '50%',
              background: 'rgba(220, 210, 198, 0.18)',
              filter: 'blur(45px)',
              left: '18%',
              top: '18%',
            }}
            animate={{
              scale: [0.85, 1.15, 0.85],
              opacity: [0.35, 0.7, 0.35],
            }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* Rotating orbital rings */}
          <motion.div
            className="art-orbit art-orbit--a"
            animate={{ rotate: 360 }}
            transition={{ duration: 35, repeat: Infinity, ease: 'linear' }}
          />

          <motion.div
            className="art-orbit art-orbit--b"
            animate={{ rotate: -360 }}
            transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
          />

          {/* Back floating AI analysis card */}
          <motion.div
            className="art-card art-card--back"
            animate={{ y: [0, -12, 0], rotate: [-2, 0, -2] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <span className="art-card__tiny">AI ANALYSIS</span>
            <div className="art-line" />
            <div className="art-line art-line--short" />
            <div className="art-dots"><i /><i /><i /></div>
          </motion.div>

          {/* Front floating AI result card */}
          <motion.div
            className="art-card art-card--front"
            animate={{ y: [0, 9, 0], rotate: [0, 1.2, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <motion.span
              className="art-card__icon"
              animate={{ scale: [1, 1.12, 1], rotate: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Sparkles size={22} />
            </motion.span>

            <div>
              <strong>Concerns identified.</strong>
              <small>Evidence and recommendations prepared.</small>
            </div>

            <motion.span
              className="art-card__check"
              animate={{ scale: [1, 1.18, 1] }}
              transition={{ duration: 2.5, repeat: Infinity }}
            >
              ✓
            </motion.span>
          </motion.div>

          <motion.span
            className="art-star art-star--one"
            animate={{ rotate: 360, scale: [1, 1.2, 1] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
          >
            ✳
          </motion.span>

          <motion.span
            className="art-star art-star--two"
            animate={{ rotate: -360, scale: [1, 0.8, 1] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
          >
            ✳
          </motion.span>
        </motion.div>
      </motion.section>

      {/* Statistics */}
      <motion.section
        className="stats-grid"
        aria-label="Your request summary"
        variants={pageVariants}
      >
        <StatCard label="Requests submitted" value={stats.total} note="Across your student account" icon={MessageCircle} tone="sage" />
        <StatCard label="Currently active" value={stats.active} note="Being reviewed or awaiting a step" icon={Sparkles} tone="sand" />
        <StatCard label="Resolved" value={stats.resolved} note="Requests with an outcome" icon={HeartHandshake} tone="blue" />
      </motion.section>

      {/* Dashboard columns */}
      <motion.div className="dashboard-columns" variants={itemVariants}>
        <section className="dashboard-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">RECENT ACTIVITY</p>
              <h2>Your support requests</h2>
            </div>
            <Link to="/app/tickets" className="text-link">
              View all <ArrowUpRight size={16} />
            </Link>
          </div>

          {recent.length ? (
            <motion.div
              className="ticket-list ticket-list--dashboard"
              variants={pageVariants}
            >
              {recent.map((ticket) => (
                <motion.div
                  key={ticket.id}
                  variants={cardVariants}
                  whileHover={{ y: -3, transition: { duration: 0.2 } }}
                >
                  <TicketCard ticket={ticket} compact />
                </motion.div>
              ))}
            </motion.div>
          ) : (
            <div className="empty-panel">
              <span className="empty-panel__icon"><MessageCircle size={21} /></span>
              <h3>Your requests will live here.</h3>
              <p>Start by sharing a concern. Our AI will help identify and organise the support you need.</p>
              <Link to="/app/submit" className="button button--primary button--small">
                Analyse your first concern <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </section>

        <aside className="dashboard-aside">
          <motion.div
            className="path-card"
            variants={cardVariants}
            whileHover={{ y: -4, transition: { duration: 0.25 } }}
          >
            <div className="path-card__heading">
              <span className="path-card__symbol"><Compass size={18} /></span>
              <span className="eyebrow">HOW CAMPUSFLOW USES AI</span>
            </div>
            <h3>From your message to actionable support.</h3>
            <div className="support-steps">
              <div className="support-step">
                <span>01</span>
                <div>
                  <strong>Analyse your message</strong>
                  <small>Understand the situation described in your own words.</small>
                </div>
              </div>
              <div className="support-step">
                <span>02</span>
                <div>
                  <strong>Detect separate concerns</strong>
                  <small>Classify concerns and extract relevant evidence.</small>
                </div>
              </div>
              <div className="support-step">
                <span>03</span>
                <div>
                  <strong>Recommend the right support</strong>
                  <small>Suggest departments and priority for your review.</small>
                </div>
              </div>
            </div>
            <Link to="/app/submit" className="path-card__link">
              Try AI analysis <ArrowRight size={15} />
            </Link>
          </motion.div>

          <motion.div
            className={`inbox-nudge ${latestNotification ? 'inbox-nudge--unread' : ''}`}
            variants={cardVariants}
          >
            <div className="inbox-nudge__icon"><BookOpen size={18} /></div>
            <div>
              <strong>{latestNotification ? 'You have an update' : 'Stay in the loop'}</strong>
              <p>{latestNotification ? latestNotification.title : 'New messages and status changes appear in your updates.'}</p>
              <Link to="/app/notifications">
                {unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : 'View updates'}
                <ArrowRight size={13} />
              </Link>
            </div>
          </motion.div>
        </aside>
      </motion.div>

      {/* Categories */}
      <motion.section className="category-strip" variants={itemVariants}>
        <div>
          <p className="eyebrow">WHAT OUR AI CAN HELP IDENTIFY</p>
          <h2>Big concerns, small questions — all welcome.</h2>
        </div>
        <div className="category-tags">
          <span><BookOpen size={14} /> Academics</span>
          <span><Wallet size={14} /> Finance</span>
          <span><HeartHandshake size={14} /> Wellbeing</span>
          <span><Briefcase size={14} /> Career</span>
          <span><Plus size={14} /> And more</span>
        </div>
      </motion.section>
    </motion.div>
  );
}

function ShieldCheckMini() {
  return <span className="mini-shield">✓</span>;
}
