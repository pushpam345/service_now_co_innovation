
import {
  Bell,
  CheckCheck,
  ChevronRight,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router';
import { motion } from 'motion/react';

import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAppData } from '../../context/AppDataContext';
import { formatDateTime, timeAgo } from '../../utils/format';

function NotificationIcon({ type }) {
  if (type === 'request') return <MessageSquare size={17} />;
  if (type === 'created') return <Sparkles size={17} />;
  return <Bell size={17} />;
}

export default function Notifications() {
  const {
    notifications,
    notificationsLoading,
    notificationsError,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    unreadCount,
  } = useAppData();

  return (
    <>
      {/* Editorial heading reveal */}
      <motion.div
        initial={{ clipPath: 'inset(0 100% 0 0)' }}
        animate={{ clipPath: 'inset(0 0 0 0)' }}
        transition={{
          duration: 0.95,
          ease: [0.76, 0, 0.24, 1],
        }}
      >
        <PageHeading
          eyebrow="WHAT'S NEW"
          title="Your updates"
          description="A quiet place to keep up with replies, requests for information, and changes to your support tickets."
          action={
            unreadCount > 0 ? (
              <motion.button
                className="button button--outline button--small"
                onClick={markAllNotificationsRead}
                whileTap={{ scale: 0.96 }}
                whileHover={{ y: -2 }}
              >
                <CheckCheck size={15} />
                Mark all as read
              </motion.button>
            ) : null
          }
        />
      </motion.div>

      {notificationsError && (
        <Notice kind="error">
          {notificationsError}{' '}
          <button type="button" className="text-button" onClick={refreshNotifications}>
            Retry
          </button>
        </Notice>
      )}

      {notificationsLoading && (
        <div className="loading-strip">
          <span className="button-spinner" />
          Loading your notifications…
        </div>
      )}

      {/* Summary panel */}
      <motion.div
        className="notifications-summary"
        initial={{ opacity: 0, y: 22, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{
          duration: 0.75,
          delay: 0.12,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <motion.span
          className="notifications-summary__icon"
          initial={{ rotate: -18, scale: 0.7 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{
            duration: 0.65,
            delay: 0.3,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <Bell size={19} />
        </motion.span>

        <div>
          <strong>
            {unreadCount
              ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
              : "You're all caught up"}
          </strong>

          <p>
            {unreadCount
              ? 'Open an update to see the related request.'
              : 'New activity will appear here when a request changes.'}
          </p>
        </div>

        <motion.span
          className="notifications-summary__count"
          key={notifications.length}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.35 }}
        >
          {notifications.length} total
        </motion.span>
      </motion.div>

      {/* Notification journal */}
      {notifications.length ? (
        <motion.div className="notification-list">
          {notifications.map((item, index) => (
            <motion.article
              className={`notification-item ${
                item.read ? '' : 'notification-item--unread'
              }`}
              key={item.id}
              initial={{
                opacity: 0,
                x: 20,
              }}
              animate={{
                opacity: 1,
                x: 0,
              }}
              transition={{
                duration: 0.65,
                delay: 0.15 + Math.min(index * 0.1, 0.45),
                ease: [0.22, 1, 0.36, 1],
              }}
              whileHover={{
                x: 4,
                transition: { duration: 0.2 },
              }}
            >
              {/* Notification icon */}
              <motion.span
                className={`notification-item__icon notification-item__icon--${
                  item.type || 'update'
                }`}
                whileHover={{
                  rotate: item.read ? 0 : -8,
                  scale: 1.1,
                }}
                transition={{ duration: 0.2 }}
              >
                <NotificationIcon type={item.type} />
              </motion.span>

              <div className="notification-item__body">
                <div className="notification-item__heading">
                  <strong>{item.title}</strong>

                  {!item.read && (
                    <motion.span
                      className="unread-label"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{
                        delay: 0.35 + Math.min(index * 0.1, 0.4),
                        duration: 0.35,
                      }}
                    >
                      NEW
                    </motion.span>
                  )}
                </div>

                <p>{item.body}</p>

                <div className="notification-item__meta">
                  <time title={formatDateTime(item.created_at)}>
                    {timeAgo(item.created_at)}
                  </time>

                  {item.ticket_id && <span>{item.ticket_id}</span>}
                </div>
              </div>

              <div className="notification-item__actions">
                {!item.read && (
                  <motion.button
                    className="text-button"
                    onClick={() => markNotificationRead(item.id)}
                    whileHover={{ x: -2 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    Mark read
                  </motion.button>
                )}

                {item.ticket_id && (
                  <Link
                    to={`/app/tickets/${item.ticket_id}`}
                    onClick={() => markNotificationRead(item.id)}
                    aria-label={`Open ${item.ticket_id}`}
                  >
                    <motion.span
                      whileHover={{ x: 3 }}
                      transition={{ duration: 0.2 }}
                    >
                      <ChevronRight size={18} />
                    </motion.span>
                  </Link>
                )}
              </div>
            </motion.article>
          ))}
        </motion.div>
      ) : (
        /* Empty state */
        <motion.div
          className="empty-panel empty-panel--large"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.7,
            delay: 0.2,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <motion.span
            className="empty-panel__icon"
            initial={{ rotate: -12, scale: 0.8 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ duration: 0.6 }}
          >
            <Bell size={22} />
          </motion.span>

          <h3>No updates yet.</h3>

          <p>
            When a request is assigned, updated, or resolved, you'll see it
            here.
          </p>
        </motion.div>
      )}
    </>
  );
}
