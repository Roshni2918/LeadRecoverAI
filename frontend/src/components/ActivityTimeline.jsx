const typeConfig = {
  lead_created: { icon: '●', color: 'var(--accent)', label: 'Lead Created' },
  action_executed: { icon: '✓', color: 'var(--success)', label: 'Action Executed' },
  prediction_made: { icon: '◈', color: '#a855f7', label: 'Prediction Made' },
  lead_updated: { icon: '○', color: 'var(--text-muted)', label: 'Lead Updated' },
};

export default function ActivityTimeline({ activities = [] }) {
  if (!activities.length) {
    return (
      <div className="empty-state" style={{ padding: 30 }}>
        <div className="empty-icon">📋</div>
        <div className="empty-title">No Activity</div>
        <div className="empty-desc">No recorded activities for this lead yet.</div>
      </div>
    );
  }

  return (
    <div className="timeline">
      {activities.map((a, i) => {
        const config = typeConfig[a.activity_type] || { icon: '•', color: 'var(--text-muted)', label: a.activity_type || 'Activity' };
        return (
          <div className="timeline-item" key={a.id || i}>
            <div className="timeline-dot" style={{ color: config.color }}>{config.icon}</div>
            <div className="timeline-time">
              {a.created_at ? new Date(a.created_at).toLocaleString() : ''}
            </div>
            <div className="timeline-content">{config.label}</div>
            {a.description && <div className="timeline-desc">{a.description}</div>}
          </div>
        );
      })}
    </div>
  );
}
