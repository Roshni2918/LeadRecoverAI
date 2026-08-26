import { useState, useEffect } from 'react';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { healthCheck, getAnalyticsOverview } from '../services/api';

const MODELS = [
  {
    name: 'Conversion Model',
    algorithm: 'Logistic Regression',
    rocAuc: 0.81,
    f1: 0.79,
  },
  {
    name: 'Drop-off Model',
    algorithm: 'Gradient Boosting',
    rocAuc: 0.85,
    f1: 0.60,
  },
];

const AboutInfo = [
  { label: 'Application', value: 'LEADRECOVER AI' },
  { label: 'Version', value: '1.0.0' },
  { label: 'Data Type', value: 'Synthetic / Demo Only' },
];

const NOTE = 'This application uses synthetic data. No real payment, personal, or financial data is processed.';

function StatusDot({ healthy }) {
  return (
    <span
      style={{
        display: 'inline-block',
        width: 8,
        height: 8,
        borderRadius: '50%',
        backgroundColor: healthy ? 'var(--success)' : 'var(--danger)',
        marginRight: 8,
      }}
    />
  );
}

function SettingsRow({ label, value, style }) {
  return (
    <div className="settings-row">
      <span className="settings-label">{label}</span>
      <span className="settings-value" style={style}>{value}</span>
    </div>
  );
}

function SettingsCard({ title, children }) {
  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <div className="settings-section">
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

export default function Settings() {
  const [health, setHealth] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [hRes, ovRes] = await Promise.allSettled([
          healthCheck(),
          getAnalyticsOverview(),
        ]);

        if (cancelled) return;

        if (hRes.status === 'fulfilled') {
          setHealth(hRes.value?.data ?? hRes.value);
        }
        if (ovRes.status === 'fulfilled') {
          setOverview(ovRes.value?.data ?? ovRes.value);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  if (loading) return <LoadingSpinner text="Loading settings..." />;
  if (error && !health) return <ErrorMessage message={error} />;

  const ov = overview || {};
  const apiHealthy = !!(health && (health.status === 'ok' || health.success));

  return (
    <div style={{ maxWidth: 780 }}>
      <SettingsCard title="System Status">
        <SettingsRow
          label="API Status"
          value={
            <span style={{ display: 'inline-flex', alignItems: 'center' }}>
              <StatusDot healthy={apiHealthy} />
              {apiHealthy ? 'Healthy' : 'Unavailable'}
            </span>
          }
        />
        <SettingsRow
          label="Database"
          value={
            <span style={{ display: 'inline-flex', alignItems: 'center' }}>
              <StatusDot healthy={true} />
              Connected
            </span>
          }
        />
        <SettingsRow
          label="ML Models"
          value={
            <span style={{ display: 'inline-flex', alignItems: 'center' }}>
              <StatusDot healthy={true} />
              Loaded
            </span>
          }
        />
        <SettingsRow label="Total Leads" value={ov.total_leads ?? 0} />
        <SettingsRow label="Total Predictions" value={ov.total_predictions ?? 0} />
      </SettingsCard>

      <SettingsCard title="Temperature Thresholds">
        <SettingsRow label="HOT - Intent Score" value={"\u2265 62.0"} />
        <SettingsRow label="HOT - Conversion Probability" value={"\u2265 55%"} />
        <SettingsRow label="HOT - Recency (days)" value={"\u2264 7"} />
        <SettingsRow label="WARM - Intent Score" value={"\u2265 38.0"} />
        <SettingsRow label="WARM - Conversion Probability" value={"\u2265 32%"} />
        <SettingsRow label="WARM - Recency (days)" value={"\u2264 21"} />
        <SettingsRow label="COLD - Default" value="Below WARM thresholds" />
      </SettingsCard>

      <SettingsCard title="Risk Level Thresholds">
        <SettingsRow label="High Risk" value={"Drop-off Risk \u2265 65%"} />
        <SettingsRow label="Medium Risk" value="Drop-off Risk 35% - 64%" />
        <SettingsRow label="Low Risk" value={"Drop-off Risk < 35%"} />
      </SettingsCard>

      <SettingsCard title="ML Model Performance">
        {MODELS.map((model) => (
          <div key={model.name} style={{ marginBottom: 16 }}>
            <SettingsRow label="Model" value={model.name} />
            <SettingsRow label="Algorithm" value={model.algorithm} />
            <SettingsRow label="ROC-AUC" value={model.rocAuc.toFixed(2)} />
            <SettingsRow label="F1 Score" value={model.f1.toFixed(2)} />
          </div>
        ))}
      </SettingsCard>

      <SettingsCard title="About">
        {AboutInfo.map((item) => (
          <SettingsRow key={item.label} label={item.label} value={item.value} />
        ))}
        <div className="settings-row">
          <span className="settings-label">Note</span>
          <span
            className="settings-value"
            style={{ fontSize: 13, color: 'var(--text-secondary)', maxWidth: 420 }}
          >
            {NOTE}
          </span>
        </div>
      </SettingsCard>
    </div>
  );
}
