import { useMemo } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, Briefcase, Compass, HeartHandshake, MessageCircle, Plus, Sparkles, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import TicketCard from '../../components/tickets/TicketCard';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';

function StatCard({ label, value, note, icon: Icon, tone }) {
  return <div className={`stat-card stat-card--${tone}`}><div className="stat-card__top"><span>{label}</span><span className="stat-card__icon"><Icon size={18} /></span></div><strong>{value}</strong><small>{note}</small></div>;
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const { tickets, notifications, unreadCount } = useAppData();
  const stats = useMemo(() => ({
    total: tickets.length,
    active: tickets.filter((ticket) => !['RESOLVED', 'CLOSED'].includes(ticket.status)).length,
    resolved: tickets.filter((ticket) => ticket.status === 'RESOLVED' || ticket.status === 'CLOSED').length,
  }), [tickets]);
  const recent = useMemo(() => [...tickets].sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at)).slice(0, 3), [tickets]);
  const firstName = user?.name?.split(' ')[0] || 'there';
  const latestNotification = notifications.find((item) => !item.read);

  return (
    <>
      <PageHeading eyebrow="YOUR STUDENT SPACE" title={`Good to see you, ${firstName}.`} description="Whatever is on your mind, there's a way forward. Let's take it one step at a time." />

      <section className="dashboard-hero">
        <div className="dashboard-hero__copy">
          <span className="hero-overline"><span className="hero-spark">✳</span> A SUPPORT DESK THAT LISTENS</span>
          <h2>You don't need to know<br />which door to knock on.</h2>
          <p>Tell us what's happening in your own words. UniCare helps organise the next step, while you stay in control.</p>
          <Link to="/app/submit" className="button button--light">Share a concern <ArrowRight size={17} /></Link>
          <span className="hero-footnote"><ShieldCheckMini /> Your concern is handled through a reviewable support process.</span>
        </div>
        <div className="dashboard-hero__art" aria-hidden="true">
          <div className="art-orbit art-orbit--a" /><div className="art-orbit art-orbit--b" />
          <div className="art-card art-card--back"><span className="art-card__tiny">SUPPORT PATH</span><div className="art-line" /><div className="art-line art-line--short" /><div className="art-dots"><i /><i /><i /></div></div>
          <div className="art-card art-card--front"><span className="art-card__icon"><HeartHandshake size={22} /></span><div><strong>One step at a time.</strong><small>We'll help you find your next step.</small></div><span className="art-card__check">✓</span></div>
          <span className="art-star art-star--one">✳</span><span className="art-star art-star--two">✳</span>
        </div>
      </section>

      <section className="stats-grid" aria-label="Your request summary">
        <StatCard label="Requests submitted" value={stats.total} note="Across your student account" icon={MessageCircle} tone="sage" />
        <StatCard label="Currently active" value={stats.active} note="Being reviewed or awaiting a step" icon={Sparkles} tone="sand" />
        <StatCard label="Resolved" value={stats.resolved} note="Requests with an outcome" icon={HeartHandshake} tone="blue" />
      </section>

      <div className="dashboard-columns">
        <section className="dashboard-section">
          <div className="section-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>Your support requests</h2></div><Link to="/app/tickets" className="text-link">View all <ArrowUpRight size={16} /></Link></div>
          {recent.length ? <div className="ticket-list ticket-list--dashboard">{recent.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} compact />)}</div> : <div className="empty-panel"><span className="empty-panel__icon"><MessageCircle size={21} /></span><h3>Your requests will live here.</h3><p>Start by telling us what's happening. We'll help organise the next step.</p><Link to="/app/submit" className="button button--primary button--small">Share your first concern <ArrowRight size={15} /></Link></div>}
        </section>

        <aside className="dashboard-aside">
          <div className="path-card">
            <div className="path-card__heading"><span className="path-card__symbol"><Compass size={18} /></span><span className="eyebrow">A CLEARER WAY FORWARD</span></div>
            <h3>Support, without the runaround.</h3>
            <div className="support-steps">
              <div className="support-step"><span>01</span><div><strong>Tell us</strong><small>Share the situation in your own words.</small></div></div>
              <div className="support-step"><span>02</span><div><strong>Review together</strong><small>Check the suggested concern and route.</small></div></div>
              <div className="support-step"><span>03</span><div><strong>Track progress</strong><small>See updates in one place.</small></div></div>
            </div>
            <Link to="/app/submit" className="path-card__link">Start a request <ArrowRight size={15} /></Link>
          </div>
          <div className={`inbox-nudge ${latestNotification ? 'inbox-nudge--unread' : ''}`}>
            <div className="inbox-nudge__icon"><BookOpen size={18} /></div>
            <div><strong>{latestNotification ? 'You have an update' : 'Stay in the loop'}</strong><p>{latestNotification ? latestNotification.title : 'New messages and status changes appear in your updates.'}</p><Link to="/app/notifications">{unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : 'View updates'} <ArrowRight size={13} /></Link></div>
          </div>
        </aside>
      </div>

      <section className="category-strip">
        <div><p className="eyebrow">YOU CAN COME TO US ABOUT</p><h2>Big concerns, small questions — all welcome.</h2></div>
        <div className="category-tags"><span><BookOpen size={14} /> Academics</span><span><Wallet size={14} /> Finance</span><span><HeartHandshake size={14} /> Wellbeing</span><span><Briefcase size={14} /> Career</span><span><Plus size={14} /> And more</span></div>
      </section>
    </>
  );
}

function ShieldCheckMini() {
  return <span className="mini-shield">✓</span>;
}
