import { useEffect, useState } from 'react';
import { ArrowLeft, Building2, CalendarDays, Clock3, FileText, Flag, MessageCircle, UserRound } from 'lucide-react';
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

export default function TicketDetails() {
  const { ticketId } = useParams();
  const { tickets, ticketsLoading, ticketsError } = useAppData();
  const { token } = useAuth();
  const listedTicket = tickets.find((item) => item.id === ticketId || item.ticket_id === ticketId);
  const [detailedTicket, setDetailedTicket] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(!USE_MOCK_API);
  const [detailsError, setDetailsError] = useState('');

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
        if (active) setDetailsError(error.message || 'Could not load this request.');
      })
      .finally(() => {
        if (active) setDetailsLoading(false);
      });
    return () => { active = false; };
  }, [ticketId, token]);

  const ticket = detailedTicket || listedTicket;

  if (!ticket) {
    if (ticketsLoading || detailsLoading) {
      return <><PageHeading eyebrow="REQUEST DETAILS" title="Loading your request." description="Retrieving the latest details from the support service." /><div className="loading-strip"><span className="button-spinner" /> Loading request details...</div></>;
    }
    if (detailsError || ticketsError) {
      return <><PageHeading eyebrow="REQUEST DETAILS" title="We couldn't load that request." description={detailsError || ticketsError} /><div className="empty-panel"><Link to="/app/tickets" className="button button--primary"><ArrowLeft size={16} /> Back to requests</Link></div></>;
    }
    return <><PageHeading eyebrow="REQUEST DETAILS" title="We couldn't find that request." description="It may have been removed or the link may be out of date." /><div className="empty-panel"><span className="empty-panel__icon"><FileText size={22} /></span><h3>Request not found.</h3><p>Return to your requests list to choose another item.</p><Link to="/app/tickets" className="button button--primary"><ArrowLeft size={16} /> Back to requests</Link></div></>;
  }

  return (
    <>
      <PageHeading eyebrow={`REQUEST ${ticket.ticket_id}`} title={ticket.title} description={ticket.summary || 'Your request and its support history.'} action={<Link to="/app/tickets" className="back-link"><ArrowLeft size={15} /> All requests</Link>} />
      {ticket.status === 'WAITING_FOR_STUDENT' && <Notice kind="info"><strong>Your response may be needed.</strong> Check the latest timeline update for what the support team has requested.</Notice>}
      <div className="ticket-detail-layout">
        <section className="ticket-detail-main">
          <div className="detail-status-card"><div><span className="eyebrow">CURRENT STATUS</span><TicketStatus status={ticket.status} /></div><div className="detail-status-card__updated"><Clock3 size={14} /> Updated {formatDate(ticket.updated_at || ticket.created_at)}</div></div>
          <section className="detail-panel"><div className="detail-panel__heading"><span className="detail-panel__icon"><MessageCircle size={17} /></span><div><p className="eyebrow">YOUR ORIGINAL CONCERN</p><h2>What you shared</h2></div></div><p className="original-description">{ticket.description || ticket.summary}</p><div className="detail-meta-row"><span><CalendarDays size={14} /> Submitted {formatDate(ticket.created_at)}</span><span><Flag size={14} /> {titleCase(ticket.priority || 'medium')} priority</span></div></section>
          {ticket.resolution && <section className="resolution-card"><span className="resolution-icon">✓</span><div><p className="eyebrow">RESOLUTION</p><h3>Here's what was done</h3><p>{ticket.resolution}</p></div></section>}
          <section className="detail-panel timeline-panel"><div className="detail-panel__heading"><span className="detail-panel__icon"><Clock3 size={17} /></span><div><p className="eyebrow">THE STORY SO FAR</p><h2>Request timeline</h2></div></div><TicketTimeline updates={ticket.updates || []} /></section>
        </section>

        <aside className="ticket-detail-aside">
          <div className="detail-side-card"><p className="eyebrow">REQUEST DETAILS</p><div className="detail-side-item"><span><FileText size={15} /> Request ID</span><strong>{ticket.ticket_id}</strong></div><div className="detail-side-item"><span><Building2 size={15} /> Support category</span><strong>{ticket.category}</strong></div><div className="detail-side-item"><span><Building2 size={15} /> Suggested team</span><strong>{ticket.department || 'To be assigned'}</strong></div><div className="detail-side-item"><span><UserRound size={15} /> Assigned contact</span><strong>{ticket.assigned_staff || 'Awaiting assignment'}</strong></div></div>
          <div className="detail-help-card"><span className="detail-help-mark">✳</span><h3>Need to add something?</h3><p>Keep your request history handy. When the support team asks for more information, you'll see an update here.</p><Link to="/app/notifications">Check your updates <ArrowLeft size={14} /></Link></div>
        </aside>
      </div>
    </>
  );
}
