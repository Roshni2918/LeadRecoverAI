import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  (res) => {
    const body = res.data;
    if (body && body.success !== undefined) {
      return body;
    }
    return body;
  },
  (err) => {
    const message = err.response?.data?.message || err.message || 'An error occurred';
    return Promise.reject(new Error(message));
  }
);

export const healthCheck = () => api.get('/health');

export const getLeads = (params) => api.get('/leads', { params });
export const getLead = (id) => api.get(`/leads/${id}`);
export const createLead = (data) => api.post('/leads', data);
export const updateLead = (id, data) => api.put(`/leads/${id}`, data);
export const deleteLead = (id) => api.delete(`/leads/${id}`);
export const predictLead = (id) => api.post(`/leads/${id}/predict`);

export const getPrediction = (id) => api.get(`/prediction/${id}`);
export const getExplanation = (id) => api.get(`/explanation/${id}`);

export const getRecommendation = (id) => api.get(`/recommendation/${id}`);
export const executeRecommendation = (id) => api.post(`/recommendation/${id}/execute`);

export const getAnalyticsOverview = () => api.get('/analytics/overview');
export const getRiskDistribution = () => api.get('/analytics/risk-distribution');
export const getRecoveryAnalytics = () => api.get('/analytics/recovery');
export const getActivities = (id) => api.get(`/activities/${id}`);

export default api;
