export default function ChartCard({ title, description, children, className = '' }) {
  return (
    <section className={`ops-chart-card ${className}`}>
      <div className="ops-chart-card__heading">
        <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
      </div>
      {children}
    </section>
  );
}
