function formatAction(action) {
  if (!action) return 'No action specified';
  return action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function RecommendationCard({ recommendation, onExecute, executing }) {
  if (!recommendation) return null;

  const priorityColors = { high: 'badge-high', medium: 'badge-medium', low: 'badge-low', critical: 'badge-high' };
  const priority = (recommendation.priority || '').toLowerCase();
  const action = recommendation.recommended_action || recommendation.action || recommendation.action_type;
  const recovery = recommendation.expected_recovery_probability;

  return (
    <div className="recommendation-card">
      <div className="recommendation-header">
        <span style={{ fontSize: 22 }}>{'💡'}</span>
        <span className="recommendation-title">AI Recommended Action</span>
        {priority && (
          <span className={`badge ${priorityColors[priority] || 'badge-info'}`}>
            {recommendation.priority}
          </span>
        )}
      </div>
      <div className="recommendation-body">
        <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8, color: 'var(--text-primary)' }}>
          {formatAction(action)}
        </div>
        {recommendation.reason && (
          <p style={{ marginBottom: 10 }}>{recommendation.reason}</p>
        )}
        {recovery != null && (
          <p style={{ fontSize: 15, fontWeight: 600 }}>
            Expected Recovery: <span style={{ color: 'var(--success)' }}>{recovery}%</span>
          </p>
        )}
      </div>
      <div className="recommendation-actions">
        {onExecute && (
          <button className="btn btn-primary" onClick={onExecute} disabled={executing}>
            {executing ? 'Executing...' : 'Execute Action'}
            <span className="demo-badge">DEMO</span>
          </button>
        )}
      </div>
    </div>
  );
}
