export default function RiskBadge({ level }) {
  const l = (level || '').toLowerCase();
  if (l === 'high') return <span className="badge badge-high">High</span>;
  if (l === 'medium') return <span className="badge badge-medium">Medium</span>;
  if (l === 'low') return <span className="badge badge-low">Low</span>;
  return <span className="badge badge-info">{level || 'N/A'}</span>;
}
