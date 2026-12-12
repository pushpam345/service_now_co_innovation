import { Bell, CheckCheck, ChevronRight, MessageSquare, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import { useAppData } from '../../context/AppDataContext';
import { formatDateTime, timeAgo } from '../../utils/format';

function NotificationIcon({ type }) {
  if (type === 'request') return <MessageSquare size={17} />;
  if (type === 'created') return <Sparkles size={17} />;
  return <Bell size={17} />;
}

export default function Notifications() {
  const { notifications, markNotificationRead, markAllNotificationsRead, unreadCount } = useAppData();

  return (
    <>
      <PageHeading eyebrow="WHAT'S NEW" title="Your updates" description="A quiet place to keep up with replies, requests for information, and changes to your support tickets." action={unreadCount > 0 ? <button className="button button--outline button--small" onClick={markAllNotificationsRead}><CheckCheck size={15} /> Mark all as read</button> : null} />
      <div className="notifications-summary"><span className="notifications-summary__icon"><Bell size={19} /></span><div><strong>{unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : "You're all caught up"}</strong><p>{unreadCount ? 'Open an update to see the related request.' : 'New activity will appear here when a request changes.'}</p></div><span className="notifications-summary__count">{notifications.length} total</span></div>
      {notifications.length ? <div className="notification-list">{notifications.map((item) => (
        <article className={`notification-item ${item.read ? '' : 'notification-item--unread'}`} key={item.id}>
          <span className={`notification-item__icon notification-item__icon--${item.type || 'update'}`}><NotificationIcon type={item.type} /></span>
          <div className="notification-item__body"><div className="notification-item__heading"><strong>{item.title}</strong>{!item.read && <span className="unread-label">NEW</span>}</div><p>{item.body}</p><div className="notification-item__meta"><time title={formatDateTime(item.created_at)}>{timeAgo(item.created_at)}</time>{item.ticket_id && <span>{item.ticket_id}</span>}</div></div>
          <div className="notification-item__actions">{!item.read && <button className="text-button" onClick={() => markNotificationRead(item.id)}>Mark read</button>}{item.ticket_id && <Link to={`/app/tickets/${item.ticket_id}`} onClick={() => markNotificationRead(item.id)} aria-label={`Open ${item.ticket_id}`}><ChevronRight size={18} /></Link>}</div>
        </article>
      ))}</div> : <div className="empty-panel empty-panel--large"><span className="empty-panel__icon"><Bell size={22} /></span><h3>No updates yet.</h3><p>When a request is assigned, updated, or resolved, you'll see it here.</p></div>}
    </>
  );
}
