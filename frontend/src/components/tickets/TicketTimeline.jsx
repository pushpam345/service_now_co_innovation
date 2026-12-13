import { Check, Circle, MessageSquare, RefreshCw, Send, UserRound } from 'lucide-react';
import { formatDateTime } from '../../utils/format';

function iconFor(kind) {
  if (kind === 'created') return Send;
  if (kind === 'assigned') return UserRound;
  if (kind === 'request') return MessageSquare;
  if (kind === 'resolved') return Check;
  if (kind === 'update') return RefreshCw;
  return Circle;
}

export default function TicketTimeline({ updates = [] }) {
  const sorted = [...updates].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  if (!sorted.length) return <p className="muted-copy">There are no updates yet. New activity will appear here.</p>;
  return (
    <div className="timeline">
      {sorted.map((item, index) => {
        const Icon = iconFor(item.kind);
        return (
          <div className={`timeline-item ${index === sorted.length - 1 ? 'timeline-item--last' : ''}`} key={item.id || `${item.title}-${index}`}>
            <div className={`timeline-marker timeline-marker--${item.kind || 'default'}`}><Icon size={15} /></div>
            <div className="timeline-content">
              <div className="timeline-content__top"><strong>{item.title}</strong><time>{formatDateTime(item.created_at)}</time></div>
              <p>{item.message}</p>
              <span className="timeline-actor">{item.actor || 'CampusFlow support team'}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
