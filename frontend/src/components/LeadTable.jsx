import RiskBadge from './RiskBadge';
import TemperatureBadge from './TemperatureBadge';
import ProbabilityBar from './ProbabilityBar';

export default function LeadTable({ leads = [], onRowClick, sortBy, onSort }) {
  const columns = [
    { key: 'lead_id', label: 'Lead ID' },
    { key: 'name', label: 'Name' },
    { key: 'company', label: 'Company' },
    { key: 'source', label: 'Source' },
    { key: 'intent_score', label: 'Intent' },
    { key: 'conversion_probability', label: 'Conv %' },
    { key: 'drop_off_risk', label: 'Risk' },
    { key: 'temperature', label: 'Temp' },
  ];

  const handleSort = (key) => {
    if (onSort) onSort(key);
  };

  return (
    <div className="table-container">
      <table>
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() => handleSort(col.key)}
                style={sortBy === col.key ? { color: 'var(--accent)' } : {}}
              >
                {col.label} {sortBy === col.key ? '\u25B2' : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr
              key={lead.id || lead.lead_id}
              onClick={() => onRowClick && onRowClick(lead)}
              style={{ cursor: onRowClick ? 'pointer' : 'default' }}
            >
              <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{lead.lead_id || lead.id}</td>
              <td>{lead.name || 'Unknown'}</td>
              <td>{lead.company || '-'}</td>
              <td>{lead.source || '-'}</td>
              <td>{lead.intent_score != null ? lead.intent_score.toFixed(1) : '-'}</td>
              <td>
                <ProbabilityBar value={(lead.conversion_probability || 0) * 100} />
              </td>
              <td>
                <RiskBadge level={lead.drop_off_risk} />
              </td>
              <td>
                <TemperatureBadge temperature={lead.temperature} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
