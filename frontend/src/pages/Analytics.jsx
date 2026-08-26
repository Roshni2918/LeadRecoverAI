import { useState, useEffect } from 'react';
import {
  PieChart, Pie, Cell, BarChart, Bar,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import ChartCard from '../components/ChartCard';
import KPICard from '../components/KPICard';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import {
  getAnalyticsOverview, getRiskDistribution, getRecoveryAnalytics,
} from '../services/api';

const COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#a855f7', '#ec4899'];

export default function Analytics() {
  const [overview, setOverview] = useState(null);
  const [riskDist, setRiskDist] = useState(null);
  const [recovery, setRecovery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const [ovRes, riskRes, recRes] = await Promise.allSettled([
          getAnalyticsOverview(),
          getRiskDistribution(),
          getRecoveryAnalytics(),
        ]);
        if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data);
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

  if (loading) return <LoadingSpinner text="Loading analytics..." />;
  if (error) return <ErrorMessage message={error} />;

  const ov = overview || {};
  const rd = riskDist || {};
  const rc = recovery || {};

  const tempDist = ov.temperature_distribution || {};
  const tempData = Object.entries(tempDist).map(([name, value]) => ({ name, value }));

  const sourceDist = ov.source_distribution || {};
  const sourceData = Object.entries(sourceDist).map(([name, value]) => ({ name, value }));

  const industryDist = ov.industry_distribution || {};
  const industryData = Object.entries(industryDist).map(([name, value]) => ({ name, value }));

  const riskLevels = rd.risk_levels || {};
  const riskData = Object.entries(riskLevels).map(([name, value]) => ({ name, value }));

  const recBuckets = rc.recovery_buckets || {};
  const recoveryBucketData = Object.entries(recBuckets).map(([name, value]) => ({
    name: `${name} recovery`,
    value,
  }));

  const recDist = rc.recommendation_distribution || {};
  const recData = Object.entries(recDist).map(([name, value]) => ({
    name: name.replace(/_/g, ' '),
    value,
  }));

  return (
    <div>
      <div className="kpi-grid">
        <KPICard title="Total Leads" value={ov.total_leads || 0} icon={'\u{1F465}'} color="blue" />
        <KPICard title="Total Predictions" value={ov.total_predictions || 0} icon={'\u{1F52E}'} color="purple" />
        <KPICard title="Avg Intent Score" value={ov.avg_intent_score || 0} icon={'\u{1F4CA}'} color="amber" />
        <KPICard title="Avg Conversion %" value={`${ov.avg_conversion_probability || 0}%`} icon={'\u{1F4C8}'} color="green" />
        <KPICard title="Avg Drop-off Risk" value={`${ov.avg_dropoff_risk || 0}%`} icon={'\u26A0'} color="red" />
        <KPICard title="Avg Recovery %" value={`${ov.avg_recovery_probability || 0}%`} icon={'\u2714'} color="green" />
      </div>

      <div className="charts-grid">
        {tempData.length > 0 && (
          <ChartCard title="Temperature Distribution">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={tempData} cx="50%" cy="50%" innerRadius={55} outerRadius={95} dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {tempData.map((entry, i) => (
                    <Cell key={i} fill={entry.name === 'HOT' ? '#ef4444' : entry.name === 'WARM' ? '#f59e0b' : '#3b82f6'} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {riskData.length > 0 && (
          <ChartCard title="Risk Level Distribution">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={riskData} cx="50%" cy="50%" innerRadius={55} outerRadius={95} dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {riskData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {sourceData.length > 0 && (
          <ChartCard title="Leads by Source">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={sourceData}>
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {sourceData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {industryData.length > 0 && (
          <ChartCard title="Leads by Industry">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={industryData}>
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {industryData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {recoveryBucketData.length > 0 && (
          <ChartCard title="Recovery Opportunity Buckets">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={recoveryBucketData} cx="50%" cy="50%" innerRadius={55} outerRadius={95} dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {recoveryBucketData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {recData.length > 0 && (
          <ChartCard title="Recommendation Distribution">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={recData} layout="vertical">
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={160} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {recData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}
      </div>
    </div>
  );
}
