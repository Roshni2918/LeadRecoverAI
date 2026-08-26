function toTitleCase(str) {
  if (!str) return '';
  return str.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function AIExplanation({ explanation, title = 'Why AI Thinks This' }) {
  if (!explanation) return null;

  const topPositive = explanation.top_positive_factors || explanation.positive_factors || [];
  const topNegative = explanation.top_negative_factors || explanation.negative_factors || [];
  const hasFactors = topPositive.length > 0 || topNegative.length > 0;

  if (!hasFactors && !explanation.summary) return null;

  const allContributions = [...topPositive, ...topNegative].map(f => Math.abs(f.contribution || 0));
  const maxContrib = Math.max(...allContributions, 0.01);

  return (
    <div className="explanation-section">
      <h3>{title}</h3>
      {explanation.summary && (
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16, lineHeight: 1.7 }}>
          {explanation.summary}
        </p>
      )}
      {topPositive.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <h4 style={{ fontSize: 13, color: 'var(--success)', marginBottom: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            ↑ Positive Signals
          </h4>
          <ul className="factor-list">
            {topPositive.map((f, i) => {
              const pct = Math.min(100, Math.round(((Math.abs(f.contribution || 0)) / maxContrib) * 100));
              return (
                <li className="factor-item" key={i}>
                  <div style={{ flex: 1 }}>
                    <span className="factor-label">{toTitleCase(f.feature || f.name || f.factor)}</span>
                    <div className="shap-bar positive" style={{ width: `${pct}%`, marginTop: 4 }} />
                  </div>
                  <span className="factor-value positive">
                    +{typeof f.contribution === 'number' ? (f.contribution * 100).toFixed(1) : f.contribution || f.value || f.impact}%
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {topNegative.length > 0 && (
        <div>
          <h4 style={{ fontSize: 13, color: 'var(--danger)', marginBottom: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            ↓ Negative Signals
          </h4>
          <ul className="factor-list">
            {topNegative.map((f, i) => {
              const pct = Math.min(100, Math.round(((Math.abs(f.contribution || 0)) / maxContrib) * 100));
              return (
                <li className="factor-item" key={i}>
                  <div style={{ flex: 1 }}>
                    <span className="factor-label">{toTitleCase(f.feature || f.name || f.factor)}</span>
                    <div className="shap-bar negative" style={{ width: `${pct}%`, marginTop: 4 }} />
                  </div>
                  <span className="factor-value negative">
                    {typeof f.contribution === 'number' ? (f.contribution * 100).toFixed(1) : f.contribution || f.value || f.impact}%
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
