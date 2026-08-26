import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie,
} from 'recharts';
import ChartCard from '../components/ChartCard';
import TemperatureBadge from '../components/TemperatureBadge';
import RiskBadge from '../components/RiskBadge';
import ProbabilityBar from '../components/ProbabilityBar';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import EmptyState from '../components/EmptyState';
import KPICard from '../components/KPICard';
import { getLeads, getAnalyticsOverview, getRiskDistribution, getRecoveryAnalytics } from '../services/api';

const COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#a855f7', '#ec4899'];

export default function AIInsights() {
  const navigate = useNavigate();
  const [leads, setLeads] = useState([]);
  const [overview, setOverview] = useState(null);
  const [riskDist, setRiskDist] = useState(null);
  const [recovery, setRecovery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const [leadsRes, overviewRes, riskRes, recRes] = await Promise.allSettled([
          getLeads({ per_page: 200 }),
          getAnalyticsOverview(),
          getRiskDistribution(),
          getRecoveryAnalytics(),
        ]);
        if (leadsRes.status === 'fulfilled') {
          const d = leadsRes.value;
          setLeads(d.data?.leads || d.leads || []);
        }
        if (overviewRes.status === 'fulfilled') setOverview(overviewRes.value.data);
        if (riskRes.status === 'fulfilled') setRiskDist(riskRes.value.data);
        if (recRes.status === 'fulfilled') setRecovery(recRes.value.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSpinner text="Loading AI insights..." />;
  if (error) return <ErrorMessage message={error} />;

  const leadsWithPrediction = leads.filter((l) => l.intent_score != null);

  const highIntentInactiveCount = leadsWithPrediction.filter(
    (l) => (l.intent_score || 0) >= 50 && (l.last_activity_days || 0) > 3
  ).length;

  const topRecovery = [...leadsWithPrediction]
    .sort((a, b) => (b.recovery_probability || 0) - (a.recovery_probability || 0))
    .slice(0, 10);

  const highestRisk = [...leadsWithPrediction]
    .sort((a, b) => (b.dropoff_risk || 0) - (a.dropoff_risk || 0))
    .slice(0, 10);

  const highIntentInactive = [...leadsWithPrediction]
    .filter((l) => (l.intent_score || 0) >= 50 && (l.last_activity_days || 0) > 3)
    .sort((a, b) => (b.intent_score || 0) - (a.intent_score || 0))
    .slice(0, 10);

  const recDist = recovery?.recommendation_distribution || {};
  const recData = Object.entries(recDist).map(([name, value]) => ({
    name: name.replace(/_/g, ' '),
    value,
  }));

  const riskLevels = riskDist?.risk_levels || {};
  const riskData = Object.entries(riskLevels).map(([name, value]) => ({ name, value }));

  const ov = overview || {};
  const totalLeads = leads.length || ov.total_leads || 0;

  const leadsWithDemo = leadsWithPrediction.filter((l) => l.demo_completed === 1 || l.demo_completed === true);
  const leadsWithoutDemo = leadsWithPrediction.filter((l) => l.demo_completed !== 1 && l.demo_completed !== true);
  const avgConvDemo = leadsWithDemo.length > 0
    ? (leadsWithDemo.reduce((s, l) => s + (l.conversion_probability || 0), 0) / leadsWithDemo.length * 100).toFixed(1)
    : '0';
  const avgConvNoDemo = leadsWithoutDemo.length > 0
    ? (leadsWithoutDemo.reduce((s, l) => s + (l.conversion_probability || 0), 0) / leadsWithoutDemo.length * 100).toFixed(1)
    : '0';

  const hotLeads = leadsWithPrediction.filter((l) => l.temperature === 'HOT');
  const coldLeads = leadsWithPrediction.filter((l) => l.temperature === 'COLD');
  const avgEngHot = hotLeads.length > 0
    ? (hotLeads.reduce((s, l) => s + (l.engagement_score || 0), 0) / hotLeads.length).toFixed(1)
    : '0';
  const avgEngCold = coldLeads.length > 0
    ? (coldLeads.reduce((s, l) => s + (l.engagement_score || 0), 0) / coldLeads.length).toFixed(1)
    : '0';

  const sourceCounts = {};
  leadsWithPrediction.forEach((l) => {
    const src = l.source || 'Unknown';
    sourceCounts[src] = (sourceCounts[src] || 0) + 1;
  });
  const topSource = Object.entries(sourceCounts).sort((a, b) => b[1] - a[1])[0];
  const topSourceName = topSource ? topSource[0] : 'N/A';
  const topSourceCount = topSource ? topSource[1] : 0;
  const topSourcePct = leadsWithPrediction.length > 0
    ? ((topSourceCount / leadsWithPrediction.length) * 100).toFixed(1)
    : '0';

  const renderLeadTable = (data) => (
    <div className="card">
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Lead</th>
              <th>Industry</th>
              <th>Intent</th>
              <th>Conv %</th>
              <th>Risk</th>
              <th>Recovery %</th>
              <th>Temperature</th>
            </tr>
          </thead>
          <tbody>
            {data.map((l) => (
              <tr
                key={l.lead_id}
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/leads/${l.lead_id}`)}
              >
                <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{l.lead_id}</td>
                <td>{l.industry || '-'}</td>
                <td>{l.intent_score?.toFixed(1) || '-'}</td>
                <td><ProbabilityBar value={(l.conversion_probability || 0) * 100} /></td>
                <td><RiskBadge level={l.risk_level} /></td>
                <td><ProbabilityBar value={(l.recovery_probability || 0) * 100} /></td>
                <td><TemperatureBadge temperature={l.temperature} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div>
      <div className="section">
        <div className="kpi-grid">
          <KPICard title="High-Intent Inactive" value={highIntentInactiveCount} icon={'\u26A0'} color="red" />
          <KPICard title="Top Recovery Leads" value={topRecovery.length} icon={'\u{1F525}'} color="green" />
          <KPICard title="Highest-Risk Leads" value={highestRisk.length} icon={'\u26A0'} color="amber" />
          <KPICard title="Leads Analyzed" value={leadsWithPrediction.length} icon={'\u{1F4CA}'} color="blue" />
        </div>
      </div>

      <div className="section">
        <div style={{
          background: 'linear-gradient(135deg, rgba(59,130,246,.08), rgba(168,85,247,.08))',
          border: '1px solid rgba(59,130,246,.2)',
          borderRadius: 'var(--radius)',
          padding: 20,
          marginBottom: 24,
        }}>
          <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
            {'\u2605'} AI-Powered Insights
          </div>
          <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            {highIntentInactiveCount > 0 ? (
              <span>
                <strong>{highIntentInactiveCount}</strong> high-intent leads have been inactive for more
                than 3 days. These represent the strongest recovery opportunity.
              </span>
            ) : (
              <span>All high-intent leads are actively interacting.</span>
            )}
          </div>
        </div>
      </div>

      <div className="charts-grid">
        {riskData.length > 0 && (
          <ChartCard title="Risk Level Distribution">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={riskData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={90}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {riskData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {recData.length > 0 && (
          <ChartCard title="Most Recommended Actions">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={recData} layout="vertical">
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={140} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {recData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">Top Recovery Opportunities</span>
        </div>
        {topRecovery.length > 0 ? renderLeadTable(topRecovery) : (
          <EmptyState title="No leads with predictions" description="Run predictions to generate recovery insights." />
        )}
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">Highest-Risk Leads</span>
        </div>
        {highestRisk.length > 0 ? renderLeadTable(highestRisk) : (
          <EmptyState title="No risk data" description="No leads have risk assessments yet." />
        )}
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">High-Intent Inactive Leads</span>
        </div>
        {highIntentInactive.length > 0 ? renderLeadTable(highIntentInactive) : (
          <EmptyState title="No high-intent inactive leads" description="All high-intent leads are active." />
        )}
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">AI-Generated Insights</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(34,197,94,.06), rgba(59,130,246,.06))',
            border: '1px solid rgba(34,197,94,.2)',
            borderRadius: 'var(--radius)',
            padding: 18,
          }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, color: 'var(--text-primary)' }}>
              Demo Impact on Conversion
            </div>
            <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Leads completing demos have <strong>{avgConvDemo}%</strong> average conversion
              vs <strong>{avgConvNoDemo}%</strong> without.
            </div>
          </div>

          <div style={{
            background: 'linear-gradient(135deg, rgba(244,63,94,.06), rgba(245,158,11,.06))',
            border: '1px solid rgba(244,63,94,.2)',
            borderRadius: 'var(--radius)',
            padding: 18,
          }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, color: 'var(--text-primary)' }}>
              Engagement by Temperature
            </div>
            <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Average engagement score for HOT leads is <strong>{avgEngHot}</strong> vs <strong>{avgEngCold}</strong> for COLD leads.
            </div>
          </div>

          <div style={{
            background: 'linear-gradient(135deg, rgba(168,85,247,.06), rgba(236,72,153,.06))',
            border: '1px solid rgba(168,85,247,.2)',
            borderRadius: 'var(--radius)',
            padding: 18,
          }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, color: 'var(--text-primary)' }}>
              Top Lead Source
            </div>
            <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              The most common lead source is <strong>{topSourceName}</strong> with {topSourceCount} leads ({topSourcePct}%).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
