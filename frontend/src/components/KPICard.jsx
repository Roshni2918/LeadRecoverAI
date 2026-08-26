export default function KPICard({ title, value, icon, color = 'blue', subtitle, trend }) {
  return (
    <div className="kpi-card">
      <div className={`kpi-icon ${color}`}>{icon}</div>
      <div className="kpi-info">
        <div className="kpi-label">{title}</div>
        <div className="kpi-value">{value}</div>
        {subtitle && <div className="kpi-trend" style={{ color: 'var(--text-muted)' }}>{subtitle}</div>}
        {trend !== undefined && trend !== null && (
          <div className={`kpi-trend ${trend >= 0 ? 'up' : 'down'}`}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </div>
        )}
      </div>
    </div>
  );
}
