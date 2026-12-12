export default function StatCard({ label, value, note, icon: Icon, tone = 'sage' }) {
  return (
    <article className={`ops-stat ops-stat--${tone}`}>
      <div className="ops-stat__top">
        <span>{label}</span>
        <span className="ops-stat__icon"><Icon size={18} strokeWidth={1.8} /></span>
      </div>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}
