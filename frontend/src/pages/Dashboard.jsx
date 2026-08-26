import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import KPICard from '../components/KPICard';
import RiskBadge from '../components/RiskBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import EmptyState from '../components/EmptyState';
import {
  getLeads, getAnalyticsOverview, getRiskDistribution,
  getRecoveryAnalytics,
} from '../services/api';

function deriveRiskLevel(dropoffRisk) {
  const r = dropoffRisk || 0;
  if (r >= 65) return 'high';
  if (r >= 35) return 'medium';
  return 'low';
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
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
        const [leadsRes, overviewRes, riskRes, recoveryRes] = await Promise.allSettled([
          getLeads({ per_page: 200 }),
          getAnalyticsOverview(),
          getRiskDistribution(),
          getRecoveryAnalytics(),
        ]);

        if (leadsRes.status === 'fulfilled') {
          const leadList = leadsRes.value.data?.leads || [];
          setLeads(Array.isArray(leadList) ? leadList : []);
        }
        if (overviewRes.status === 'fulfilled') {
          setOverview(overviewRes.value.data || null);
        }
        if (riskRes.status === 'fulfilled') {
          setRiskDist(riskRes.value.data || null);
        }
        if (recoveryRes.status === 'fulfilled') {
          setRecovery(recoveryRes.value.data || null);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSpinner text="Loading dashboard..." />;
  if (error) return <ErrorMessage message={error} />;

  const ov = overview || {};
  const leadsWithPred = leads.filter((l) => l.intent_score != null);

  const totalLeads = ov.total_leads || leads.length;

  const highIntentCount = leadsWithPred.filter(
    (l) => (l.intent_score || 0) >= 50
  ).length;

  const highRiskCount = riskDist?.risk_levels?.high
    || leadsWithPred.filter((l) => deriveRiskLevel(l.dropoff_risk || l.drop_off_risk) === 'high').length;

  const recoverableCount = leadsWithPred.filter(
    (l) => (l.recovery_probability || 0) >= 40
  ).length;

  const avgRecovery = ov.avg_recovery_probability != null
    ? Math.round(ov.avg_recovery_probability)
    : leadsWithPred.length > 0
      ? Math.round(
          leadsWithPred.reduce((s, l) => s + (l.recovery_probability || 0), 0)
            / leadsWithPred.length
        )
      : 0;

  const sortedLeads = [...leadsWithPred]
    .sort((a, b) => (b.recovery_probability || 0) - (a.recovery_probability || 0));

  const topRecovery = sortedLeads.slice(0, 8);

  const highPriority = sortedLeads
    .filter((l) => deriveRiskLevel(l.dropoff_risk || l.drop_off_risk) === 'high')
    .slice(0, 3);
  const mediumPriority = sortedLeads
    .filter((l) => deriveRiskLevel(l.dropoff_risk || l.drop_off_risk) === 'medium')
    .slice(0, 3);
  const lowPriority = sortedLeads
    .filter((l) => deriveRiskLevel(l.dropoff_risk || l.drop_off_risk) === 'low')
    .slice(0, 3);

  return (
    <div>
      <div className="greeting-section">
        <div className="greeting-title">{getGreeting()}</div>
        <div className="page-subtitle" style={{ fontSize: 18, marginBottom: 4 }}>
          Your AI recovery overview
        </div>
        <div className="greeting-subtitle">
          Identify high-intent leads before they disappear.
        </div>
      </div>

      <div className="kpi-grid">
        <KPICard title="Total Leads" value={totalLeads} icon={'\u{1F465}'} color="blue" />
        <KPICard title="High Intent" value={highIntentCount} icon={'\u2B50'} color="amber" />
        <KPICard title="At Risk" value={highRiskCount} icon={'\u26A0'} color="red" />
        <KPICard title="Recoverable" value={recoverableCount} icon={'\u2714'} color="green" />
        <KPICard title="Avg Recovery %" value={`${avgRecovery}%`} icon={'\u{1F4C8}'} color="purple" />
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">Top Recovery Opportunities</span>
          <button className="btn btn-outline btn-sm" onClick={() => navigate('/leads')}>
            View All Leads
          </button>
        </div>
        {topRecovery.length > 0 ? (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
              <table className="recovery-table">
                <thead>
                  <tr>
                    <th>Lead</th>
                    <th>Company</th>
                    <th>Intent</th>
                    <th>Risk</th>
                    <th>Recovery %</th>
                    <th>Reason</th>
                    <th>Next Best Action</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {topRecovery.map((lead) => {
                    const riskLevel = deriveRiskLevel(lead.dropoff_risk || lead.drop_off_risk);
                    const recoveryProb = lead.recovery_probability || 0;
                    const reason = lead.reason || lead.prediction?.reason || null;
                    const action = lead.recommended_action || lead.recommendation?.action || null;
                    const company = lead.lead_source || lead.industry || '---';

                    return (
                      <tr key={lead.lead_id || lead.id}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {lead.lead_id || lead.id || '---'}
                        </td>
                        <td>{company}</td>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {lead.intent_score != null ? lead.intent_score : '---'}
                        </td>
                        <td><RiskBadge level={riskLevel} /></td>
                        <td>
                          <div className="prob-bar-wrapper">
                            <div className="prob-bar">
                              <div
                                className="prob-bar-fill"
                                style={{ width: `${Math.min(recoveryProb, 100)}%` }}
                              />
                            </div>
                            <span className="prob-value">{Math.round(recoveryProb)}%</span>
                          </div>
                        </td>
                        <td
                          style={{
                            maxWidth: 220,
                            whiteSpace: 'normal',
                            lineHeight: 1.4,
                            fontSize: 13,
                          }}
                          title={reason}
                        >
                          {reason || 'No assessment available'}
                        </td>
                        <td style={{ fontSize: 13 }}>
                          {action || 'View Lead'}
                        </td>
                        <td>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => navigate(`/leads/${lead.lead_id || lead.id}`)}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={'\u{1F50D}'}
            title="No recovery opportunities"
            description="No leads with prediction data available yet."
          />
        )}
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">AI Priority Queue</span>
        </div>
        <div className="charts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
          {[
            { label: 'HIGH PRIORITY', level: 'high', leads: highPriority, accentVar: '--danger' },
            { label: 'MEDIUM PRIORITY', level: 'medium', leads: mediumPriority, accentVar: '--warning' },
            { label: 'LOW PRIORITY', level: 'low', leads: lowPriority, accentVar: '--success' },
          ].map(({ label, level, leads: groupLeads, accentVar }) => (
            <div className="card" key={level}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <span className={`priority-badge ${level}`}>{label}</span>
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {groupLeads.length} lead{groupLeads.length !== 1 ? 's' : ''}
                </span>
              </div>
              {groupLeads.length > 0 ? (
                <div className="priority-section">
                  {groupLeads.map((lead) => {
                    const reason = lead.reason || lead.prediction?.reason || null;
                    const action = lead.recommended_action || lead.recommendation?.action || null;
                    const recoveryProb = lead.recovery_probability || 0;

                    return (
                      <div
                        className="priority-card"
                        key={lead.lead_id || lead.id}
                        onClick={() => navigate(`/leads/${lead.lead_id || lead.id}`)}
                        style={{ cursor: 'pointer' }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                            {lead.lead_id || lead.id}
                          </div>
                          <div
                            style={{
                              fontSize: 13,
                              color: 'var(--text-secondary)',
                              whiteSpace: 'normal',
                              lineHeight: 1.4,
                              marginBottom: action ? 6 : 0,
                            }}
                          >
                            {reason || 'No assessment available'}
                          </div>
                          {action && (
                            <div style={{ fontSize: 12, color: 'var(--accent-light)', fontWeight: 500 }}>
                              {action}
                            </div>
                          )}
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 12 }}>
                          <div className="score-label">Recovery</div>
                          <div className="score-value" style={{ fontSize: 20 }}>
                            {Math.round(recoveryProb)}%
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={level === 'high' ? '\u2705' : level === 'medium' ? '\u{1F7E1}' : '\u{1F536}'}
                  title={`No ${level} priority leads`}
                  description="No leads in this risk category."
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
