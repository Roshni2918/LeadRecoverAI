export default function TemperatureBadge({ temperature }) {
  const t = (temperature || '').toLowerCase();
  if (t === 'hot') return <span className="badge badge-hot">🔥 HOT</span>;
  if (t === 'warm') return <span className="badge badge-warm">WARM</span>;
  if (t === 'cold') return <span className="badge badge-cold">COLD</span>;
  return <span className="badge badge-info">{temperature || 'N/A'}</span>;
}
