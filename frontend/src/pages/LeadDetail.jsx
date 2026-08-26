import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import TemperatureBadge from '../components/TemperatureBadge';
import RiskBadge from '../components/RiskBadge';
import ProbabilityBar from '../components/ProbabilityBar';
import ActivityTimeline from '../components/ActivityTimeline';
import {
  getLead, getPrediction, getExplanation, getRecommendation,
  predictLead, executeRecommendation, getActivities,
} from '../services/api';

const toTitleCase = (str) =>
  str
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export default function LeadDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [lead, setLead] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const [recommendation, setRecommendation] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [predicting, setPredicting] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [leadRes, predRes, explRes, recRes, actRes] = await Promise.allSettled([
        getLead(id),
        getPrediction(id),
        getExplanation(id),
        getRecommendation(id),
        getActivities(id),
      ]);

      if (leadRes.status === 'fulfilled') setLead(leadRes.value.data);
      else setError(leadRes.reason?.message || 'Failed to load lead');

      if (predRes.status === 'fulfilled') setPrediction(predRes.value.data);
      if (explRes.status === 'fulfilled') setExplanation(explRes.value.data);
      if (recRes.status === 'fulfilled') setRecommendation(recRes.value.data);
      if (actRes.status === 'fulfilled') {
        const actData = actRes.value.data;
        setActivities(actData?.activities || actData || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRecalculate = async () => {
    setPredicting(true);
    setError(null);
    try {
      const res = await predictLead(id);
      const data = res.data || res;
      if (data.prediction) setPrediction(data.prediction);
      if (data.recommendation) setRecommendation(data.recommendation);
      showToast('Prediction recalculated successfully');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setPredicting(false);
    }
  };

  const handleExecute = async () => {
    setShowConfirmModal(false);
    setExecuting(true);
    try {
      const res = await executeRecommendation(id);
      const updated = res.data || res;
      if (updated) setRecommendation(updated.data || updated);
      showToast('Action executed successfully in Demo Mode');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setExecuting(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading lead details..." />;
  if (error && !lead) return <ErrorMessage message={error} />;

  const leadName = lead?.name || lead?.lead_id || id;
  const initials = leadName.substring(0, 2).toUpperCase();

  const positiveFactors = explanation?.top_positive_factors || [];
  const negativeFactors = explanation?.top_negative_factors || [];

  const allContributions = [...positiveFactors, ...negativeFactors].map(
    (f) => Math.abs(f.contribution || 0)
  );
  const maxContribution = allContributions.length ? Math.max(...allContributions) : 1;

  const metricFields = [
    { label: 'Website Visits', value: lead?.website_visits },
    { label: 'Product Page Visits', value: lead?.product_page_visits },
    { label: 'Pricing Page Visits', value: lead?.pricing_page_visits },
    { label: 'Email Open Rate', value: lead?.email_open_rate != null ? `${(lead.email_open_rate * 100).toFixed(1)}%` : null },
    { label: 'Email Click Rate', value: lead?.email_click_rate != null ? `${(lead.email_click_rate * 100).toFixed(1)}%` : null },
    { label: 'Follow-ups', value: lead?.followup_count },
    { label: 'Last Activity', value: lead?.last_activity_days != null ? `${lead.last_activity_days} days ago` : null },
    { label: 'Engagement Score', value: lead?.engagement_score },
    { label: 'Support Queries', value: lead?.support_queries },
    { label: 'Demo Requested', value: lead?.demo_requested ? 'Yes' : 'No' },
    { label: 'Demo Completed', value: lead?.demo_completed ? 'Yes' : 'No' },
    { label: 'Previous Interactions', value: lead?.previous_interactions },
  ];

  return (
    <div className="lead-detail-page">
      {toastMessage && (
        <div className="toast-success">{toastMessage}</div>
      )}

      <button
        className="btn btn-outline btn-sm"
        onClick={() => navigate('/leads')}
        style={{ marginBottom: 20, display: 'inline-flex', alignItems: 'center', gap: 6 }}
      >
        ← Back to Leads
      </button>

      {error && <ErrorMessage message={error} />}

      {lead && (
        <>
          {/* ── Lead Header ── */}
          <div className="card lead-header-card" style={{ marginBottom: 24 }}>
            <div className="profile-card">
              <div className="profile-avatar" style={{
                background: 'linear-gradient(135deg, #6366f1, #a855f7, #ec4899)',
                width: 72,
                height: 72,
                borderRadius: 20,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: 26,
                fontWeight: 700,
                flexShrink: 0,
              }}>
                {initials}
              </div>
              <div className="profile-info" style={{ flex: 1 }}>
                <h2 style={{ margin: '0 0 6px' }}>{lead.name || lead.lead_id}</h2>
                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 10,
                  alignItems: 'center',
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                }}>
                  <span style={{
                    background: 'var(--surface-alt)',
                    padding: '3px 10px',
                    borderRadius: 6,
                    fontFamily: 'monospace',
                    fontSize: 12,
                  }}>
                    {lead.lead_id}
                  </span>
                  {lead.industry && <span>{lead.industry}</span>}
                  {lead.company_size && <span>{lead.company_size}</span>}
                  {lead.lead_source && (
                    <span style={{
                      background: 'var(--primary-dim)',
                      color: 'var(--primary)',
                      padding: '3px 10px',
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 600,
                    }}>
                      {lead.lead_source}
                    </span>
                  )}
                  <TemperatureBadge temperature={prediction?.temperature || lead.temperature} />
                </div>
              </div>
            </div>
          </div>

          {/* ── Score Cards ── */}
          <div className="score-grid">
            <div className="score-card">
              <div className="score-label">Intent Score</div>
              <div className="score-value" style={{ color: 'var(--accent)' }}>
                {prediction?.intent_score ?? lead?.intent_score ?? '-'}
              </div>
              <ProbabilityBar value={prediction?.intent_score ?? lead?.intent_score ?? 0} />
            </div>
            <div className="score-card">
              <div className="score-label">Conversion %</div>
              <div className="score-value" style={{ color: 'var(--success)' }}>
                {prediction?.conversion_probability ?? lead?.conversion_probability ?? '-'}%
              </div>
              <ProbabilityBar value={prediction?.conversion_probability ?? lead?.conversion_probability ?? 0} />
            </div>
            <div className="score-card">
              <div className="score-label">Drop-off Risk</div>
              <div className="score-value" style={{ color: 'var(--danger)' }}>
                {prediction?.dropoff_risk ?? lead?.dropoff_risk ?? '-'}%
              </div>
              <ProbabilityBar value={prediction?.dropoff_risk ?? lead?.dropoff_risk ?? 0} />
            </div>
            <div className="score-card">
              <div className="score-label">Recovery Probability</div>
              <div className="score-value" style={{ color: '#a855f7' }}>
                {prediction?.recovery_probability ?? lead?.recovery_probability ?? '-'}%
              </div>
              <ProbabilityBar value={prediction?.recovery_probability ?? lead?.recovery_probability ?? 0} />
            </div>
          </div>

          {/* ── Two Column: Behavioral Summary + Activity Timeline ── */}
          <div className="two-col">
            <div className="card">
              <div className="card-header">
                <span className="card-title">Behavioral Summary</span>
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px 24px',
                fontSize: 14,
                color: 'var(--text-secondary)',
                padding: '0 4px',
              }}>
                {metricFields.map((field) => (
                  <div key={field.label} style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '6px 0',
                    borderBottom: '1px solid var(--border)',
                  }}>
                    <span>{field.label}</span>
                    <strong style={{ color: 'var(--text-primary)', fontSize: 14 }}>
                      {field.value ?? '-'}
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <span className="card-title">Activity Timeline</span>
              </div>
              <ActivityTimeline activities={activities} />
            </div>
          </div>

          {/* ── AI Assessment ── */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="card-header">
              <span className="card-title">AI Assessment</span>
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 20,
              padding: '0 4px',
            }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Risk Level
                </div>
                <RiskBadge risk={prediction?.risk_level || lead?.risk_level} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Primary Reason
                </div>
                <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {prediction?.reason || lead?.reason || 'No risk factors identified'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Recommended Action
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {recommendation?.recommended_action || 'No recommendation available'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Priority
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {recommendation?.priority || '-'}
                </div>
              </div>
            </div>
          </div>

          {/* ── Why AI Thinks This ── */}
          {explanation && (
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <span className="card-title">Why AI Thinks This</span>
              </div>
              {explanation.summary && (
                <div style={{
                  fontSize: 14,
                  color: 'var(--text-secondary)',
                  lineHeight: 1.6,
                  marginBottom: 20,
                  padding: '0 4px',
                }}>
                  {explanation.summary}
                </div>
              )}

              {positiveFactors.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <div style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#22c55e',
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                    marginBottom: 12,
                    paddingLeft: 4,
                  }}>
                    Positive Factors
                  </div>
                  {positiveFactors.map((factor, idx) => {
                    const width = maxContribution > 0
                      ? Math.max(4, (Math.abs(factor.contribution || 0) / maxContribution) * 100)
                      : 4;
                    return (
                      <div key={idx} style={{ marginBottom: 10, paddingLeft: 4 }}>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 4,
                          fontSize: 13,
                        }}>
                          <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                            {toTitleCase(factor.feature)}
                          </span>
                          <span style={{ color: '#22c55e', fontWeight: 600, fontSize: 12 }}>
                            +{factor.contribution?.toFixed(2)}
                          </span>
                        </div>
                        <div style={{
                          height: 8,
                          background: 'var(--surface-alt)',
                          borderRadius: 4,
                          overflow: 'hidden',
                        }}>
                          <div style={{
                            height: '100%',
                            width: `${width}%`,
                            background: 'linear-gradient(90deg, #22c55e, #4ade80)',
                            borderRadius: 4,
                            transition: 'width 0.6s ease',
                          }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {negativeFactors.length > 0 && (
                <div>
                  <div style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#ef4444',
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                    marginBottom: 12,
                    paddingLeft: 4,
                  }}>
                    Negative Factors
                  </div>
                  {negativeFactors.map((factor, idx) => {
                    const width = maxContribution > 0
                      ? Math.max(4, (Math.abs(factor.contribution || 0) / maxContribution) * 100)
                      : 4;
                    return (
                      <div key={idx} style={{ marginBottom: 10, paddingLeft: 4 }}>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 4,
                          fontSize: 13,
                        }}>
                          <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                            {toTitleCase(factor.feature)}
                          </span>
                          <span style={{ color: '#ef4444', fontWeight: 600, fontSize: 12 }}>
                            {factor.contribution?.toFixed(2)}
                          </span>
                        </div>
                        <div style={{
                          height: 8,
                          background: 'var(--surface-alt)',
                          borderRadius: 4,
                          overflow: 'hidden',
                        }}>
                          <div style={{
                            height: '100%',
                            width: `${width}%`,
                            background: 'linear-gradient(90deg, #ef4444, #f87171)',
                            borderRadius: 4,
                            transition: 'width 0.6s ease',
                          }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── AI Recommended Action (Primary CTA) ── */}
          {recommendation && (
            <div className="card" style={{
              marginBottom: 24,
              background: 'linear-gradient(135deg, rgba(99,102,241,.08), rgba(168,85,247,.08))',
              border: '1px solid rgba(99,102,241,.2)',
            }}>
              <div className="card-header">
                <span className="card-title">AI Recommended Action</span>
              </div>
              <div style={{ padding: '0 4px' }}>
                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 12,
                  marginBottom: 16,
                }}>
                  <h3 style={{ margin: 0, fontSize: 20, color: 'var(--text-primary)' }}>
                    {recommendation.recommended_action}
                  </h3>
                  {recommendation.priority && (
                    <span style={{
                      background: recommendation.priority === 'high'
                        ? 'rgba(239,68,68,.15)'
                        : recommendation.priority === 'medium'
                        ? 'rgba(234,179,8,.15)'
                        : 'rgba(99,102,241,.15)',
                      color: recommendation.priority === 'high'
                        ? '#ef4444'
                        : recommendation.priority === 'medium'
                        ? '#eab308'
                        : '#6366f1',
                      padding: '4px 12px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: 0.5,
                    }}>
                      {recommendation.priority}
                    </span>
                  )}
                </div>

                <div style={{
                  fontSize: 14,
                  color: 'var(--text-secondary)',
                  lineHeight: 1.6,
                  marginBottom: 16,
                }}>
                  <strong>Reason:</strong> {recommendation.reason || 'No reason provided'}
                </div>

                {recommendation.expected_recovery_probability != null && (
                  <div style={{
                    fontSize: 14,
                    color: 'var(--text-secondary)',
                    marginBottom: 20,
                  }}>
                    <strong>Expected Recovery:</strong>{' '}
                    <span style={{ color: '#a855f7', fontWeight: 700 }}>
                      {recommendation.expected_recovery_probability}%
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-primary"
                    onClick={() => setShowConfirmModal(true)}
                    disabled={executing}
                    style={{ minWidth: 180 }}
                  >
                    {executing ? 'Executing...' : 'Execute Action'}
                  </button>
                  <span className="demo-badge" style={{
                    background: 'rgba(234,179,8,.12)',
                    color: '#eab308',
                    padding: '4px 10px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: 0.5,
                  }}>
                    DEMO MODE
                  </span>

                  <div style={{ flex: 1 }} />

                  <button
                    className="btn btn-outline"
                    onClick={handleRecalculate}
                    disabled={predicting}
                    style={{ minWidth: 200 }}
                  >
                    {predicting ? 'Recalculating...' : 'Recalculate Prediction'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {!lead && !loading && (
        <div className="card" style={{ textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
          <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Lead Not Found</div>
          <div style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 20 }}>
            The lead "{id}" could not be found.
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/leads')}>
            Back to Leads
          </button>
        </div>
      )}

      {/* ── Confirm Execute Modal ── */}
      {showConfirmModal && (
        <div className="modal-overlay" onClick={() => setShowConfirmModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3>Confirm Execution</h3>
              <button className="modal-close" onClick={() => setShowConfirmModal(false)}>×</button>
            </div>
            <div className="modal-body" style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
              <p style={{ margin: '0 0 16px' }}>
                Execute this recommendation in <strong>Demo Mode</strong>?
              </p>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                This will simulate the action without making real changes to your CRM or contacting the lead.
              </p>
            </div>
            <div className="modal-footer">
              <button
                className="btn btn-outline"
                onClick={() => setShowConfirmModal(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleExecute}
                disabled={executing}
              >
                {executing ? 'Executing...' : 'Confirm Execute'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
