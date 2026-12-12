export default function BrandMark({ compact = false }) {
  return (
    <div className={`brand-lockup ${compact ? 'brand-lockup--compact' : ''}`} aria-label="UniCare AI">
      <span className="brand-symbol" aria-hidden="true">
        <span /><span /><span /><span />
      </span>
      {!compact && <span className="brand-name">UniCare<span>AI</span></span>}
    </div>
  );
}
