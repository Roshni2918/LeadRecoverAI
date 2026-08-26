export default function ProbabilityBar({ value = 0 }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const level = pct >= 60 ? 'high' : pct >= 35 ? 'medium' : 'low';
  return (
    <div className="prob-bar-wrapper">
      <div className="prob-bar">
        <div className={`prob-bar-fill ${level}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="prob-value">{pct}%</span>
    </div>
  );
}
