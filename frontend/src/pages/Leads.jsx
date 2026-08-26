import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import EmptyState from '../components/EmptyState';
import ProbabilityBar from '../components/ProbabilityBar';
import RiskBadge from '../components/RiskBadge';
import TemperatureBadge from '../components/TemperatureBadge';
import { getLeads, createLead, deleteLead } from '../services/api';

const INDUSTRIES = [
  { value: 'saas', label: 'SaaS' },
  { value: 'ecommerce', label: 'E-commerce' },
  { value: 'fintech', label: 'Fintech' },
  { value: 'healthcare', label: 'Healthcare' },
  { value: 'education', label: 'Education' },
  { value: 'manufacturing', label: 'Manufacturing' },
];

const COMPANY_SIZES = [
  { value: '1-10', label: '1-10' },
  { value: '11-50', label: '11-50' },
  { value: '51-200', label: '51-200' },
  { value: '201-1000', label: '201-1000' },
  { value: '1000+', label: '1000+' },
];

const LEAD_SOURCES = [
  { value: 'website', label: 'Website' },
  { value: 'demo_request', label: 'Demo Request' },
  { value: 'contact_form', label: 'Contact Form' },
  { value: 'campaign', label: 'Campaign' },
  { value: 'referral', label: 'Referral' },
  { value: 'partner', label: 'Partner' },
];

const DEFAULT_ADD_FORM = {
  lead_id: '',
  industry: 'saas',
  company_size: '11-50',
  lead_source: 'website',
};

function deriveRiskLevel(lead) {
  if (lead.risk_level) return lead.risk_level;
  const risk = lead.dropoff_risk ?? 0;
  if (risk >= 65) return 'high';
  if (risk >= 35) return 'medium';
  return 'low';
}

export default function Leads() {
  const navigate = useNavigate();

  const [leads, setLeads] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [tempFilter, setTempFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [addForm, setAddForm] = useState({ ...DEFAULT_ADD_FORM });
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const pageSize = 15;

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, per_page: pageSize };
      if (searchQuery) params.search = searchQuery;
      if (tempFilter) params.temperature = tempFilter;
      if (sourceFilter) params.source = sourceFilter;

      const res = await getLeads(params);
      const payload = res.data || res || {};
      const leadList = payload.leads || [];
      setLeads(Array.isArray(leadList) ? leadList : []);
      setTotal(payload.total || leadList.length);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchQuery, tempFilter, sourceFilter]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, tempFilter, sourceFilter]);

  const uniqueSources = [...new Set(leads.map((l) => l.lead_source).filter(Boolean))];

  const filteredLeads = riskFilter
    ? leads.filter((l) => deriveRiskLevel(l) === riskFilter)
    : leads;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const handleAddLead = async (e) => {
    e.preventDefault();
    setAdding(true);
    setError(null);
    try {
      const payload = {
        lead_id: addForm.lead_id,
        lead_source: addForm.lead_source,
        industry: addForm.industry,
        company_size: addForm.company_size,
        days_since_created: 0,
        website_visits: 0,
        email_opens: 0,
        demo_requests: 0,
        pricing_page_views: 0,
        support_tickets: 0,
        nps_score: 0,
        contract_value: 0,
        payment_history: 0,
        feature_usage: 0,
        login_frequency: 0,
        integration_count: 0,
      };
      await createLead(payload);
      setShowAddModal(false);
      setAddForm({ ...DEFAULT_ADD_FORM });
      fetchLeads();
    } catch (err) {
      setError(err.message);
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id) => {
    setDeleting(true);
    try {
      await deleteLead(id);
      setShowDeleteConfirm(null);
      fetchLeads();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="filter-bar">
        <input
          className="form-input"
          type="text"
          placeholder="Search leads..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ minWidth: 220 }}
        />
        <select
          className="form-select"
          value={tempFilter}
          onChange={(e) => setTempFilter(e.target.value)}
        >
          <option value="">All Temperatures</option>
          <option value="hot">Hot</option>
          <option value="warm">Warm</option>
          <option value="cold">Cold</option>
        </select>
        <select
          className="form-select"
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
        >
          <option value="">All Risk Levels</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          className="form-select"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="">All Sources</option>
          {uniqueSources.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
          + Add Lead
        </button>
      </div>

      {loading ? (
        <LoadingSpinner text="Loading leads..." />
      ) : error && leads.length === 0 ? (
        <ErrorMessage message={error} />
      ) : filteredLeads.length === 0 ? (
        <EmptyState
          icon={'\u{1F4CB}'}
          title="No leads found"
          description="Try adjusting your filters or add a new lead."
        />
      ) : (
        <>
          <div className="card" style={{ overflow: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '12px 14px', borderBottom: '2px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Lead ID
                  </th>
                  <th style={{ textAlign: 'left', padding: '12px 14px', borderBottom: '2px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Industry
                  </th>
                  <th style={{ textAlign: 'left', padding: '12px 14px', borderBottom: '2px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Source
                  </th>
                  <th style={{ textAlign: 'right', padding: '12px 14px', borderBottom: '2px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Intent Score
                  </th>
                  <th style={{ textAlign: 'left', padding: '12px 14px', borderBottom: '2px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Conv %
                  </th>
                  <th style={{ textAlign: 'center', padding: '12px 14px', borderBottom: '2px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Risk Level
                  </th>
                  <th style={{ textAlign: 'center', padding: '12px 14px', borderBottom: '2px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Temperature
                  </th>
                  <th style={{ textAlign: 'left', padding: '12px 14px', borderBottom: '2px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Recovery %
                  </th>
                  <th style={{ textAlign: 'center', padding: '12px 14px', borderBottom: '2px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredLeads.map((lead) => {
                  const riskLevel = deriveRiskLevel(lead);
                  return (
                    <tr
                      key={lead.id || lead.lead_id}
                      onClick={() => navigate(`/leads/${lead.id || lead.lead_id}`)}
                      style={{
                        cursor: 'pointer',
                        borderBottom: '1px solid var(--border)',
                        transition: 'background 0.15s',
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover, rgba(99,102,241,0.04))'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                      <td style={{ padding: '12px 14px', fontFamily: 'monospace', fontSize: 13, color: 'var(--primary)' }}>
                        {lead.lead_id || lead.id}
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: 14, textTransform: 'capitalize' }}>
                        {lead.industry || '-'}
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: 13 }}>
                        <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                          {(lead.lead_source || '-').replace('_', ' ')}
                        </span>
                      </td>
                      <td style={{ padding: '12px 14px', textAlign: 'right', fontSize: 14, fontWeight: 600 }}>
                        {(lead.intent_score ?? 0).toFixed(1)}
                      </td>
                      <td style={{ padding: '12px 14px', minWidth: 120 }}>
                        <ProbabilityBar value={(lead.conversion_probability ?? 0) * 100} />
                      </td>
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <RiskBadge level={riskLevel} />
                      </td>
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <TemperatureBadge temperature={lead.temperature} />
                      </td>
                      <td style={{ padding: '12px 14px', minWidth: 120 }}>
                        <ProbabilityBar value={(lead.recovery_probability ?? 0) * 100} />
                      </td>
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <button
                          className="btn btn-outline"
                          style={{ fontSize: 12, padding: '4px 12px' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/leads/${lead.id || lead.lead_id}`);
                          }}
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

          <div className="pagination">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {'\u2190'} Prev
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => Math.abs(p - page) <= 2 || p === 1 || p === totalPages)
              .map((p, i, arr) => (
                <span key={p} style={{ display: 'inline-flex', gap: 8 }}>
                  {i > 0 && arr[i - 1] !== p - 1 && (
                    <span style={{ color: 'var(--text-muted)', padding: '0 4px' }}>...</span>
                  )}
                  <button
                    className={p === page ? 'active' : ''}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                </span>
              ))}
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next {'\u2192'}
            </button>
          </div>
          <div style={{ textAlign: 'center', marginTop: 8, fontSize: 13, color: 'var(--text-muted)' }}>
            Showing {filteredLeads.length} of {total} leads
          </div>
        </>
      )}

      {showAddModal && (
        <Modal title="Add New Lead" onClose={() => setShowAddModal(false)}>
          <form onSubmit={handleAddLead}>
            <div className="form-group">
              <label className="form-label">Lead ID *</label>
              <input
                className="form-input"
                required
                placeholder="e.g. L123456"
                value={addForm.lead_id}
                onChange={(e) => setAddForm({ ...addForm, lead_id: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Industry</label>
              <select
                className="form-select"
                value={addForm.industry}
                onChange={(e) => setAddForm({ ...addForm, industry: e.target.value })}
              >
                {INDUSTRIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Company Size</label>
              <select
                className="form-select"
                value={addForm.company_size}
                onChange={(e) => setAddForm({ ...addForm, company_size: e.target.value })}
              >
                {COMPANY_SIZES.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Lead Source</label>
              <select
                className="form-select"
                value={addForm.lead_source}
                onChange={(e) => setAddForm({ ...addForm, lead_source: e.target.value })}
              >
                {LEAD_SOURCES.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="modal-footer" style={{ padding: 0, paddingTop: 12 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowAddModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={adding || !addForm.lead_id.trim()}
              >
                {adding ? 'Adding...' : 'Add Lead'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showDeleteConfirm && (
        <Modal title="Delete Lead" onClose={() => setShowDeleteConfirm(null)}>
          <p style={{ marginBottom: 20, color: 'var(--text-secondary)', fontSize: 14 }}>
            Are you sure you want to delete lead <strong>{showDeleteConfirm}</strong>? This action cannot be undone.
          </p>
          <div className="modal-footer" style={{ padding: 0, paddingTop: 12 }}>
            <button className="btn btn-outline" onClick={() => setShowDeleteConfirm(null)}>
              Cancel
            </button>
            <button
              className="btn btn-danger"
              onClick={() => handleDelete(showDeleteConfirm)}
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
