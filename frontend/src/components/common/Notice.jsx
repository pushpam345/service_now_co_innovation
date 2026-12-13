import { Info, AlertCircle, CheckCircle2 } from 'lucide-react';

const iconByKind = { info: Info, error: AlertCircle, success: CheckCircle2 };

export default function Notice({ kind = 'info', children, className = '' }) {
  const Icon = iconByKind[kind] || Info;
  return (
    <div
      className={`notice notice--${kind} ${className}`}
      role={kind === 'error' ? 'alert' : 'status'}
      aria-live={kind === 'error' ? 'assertive' : 'polite'}
    >
      <Icon size={17} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
