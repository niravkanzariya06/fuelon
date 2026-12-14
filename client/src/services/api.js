import axios from 'axios';

const resolveApiBaseUrl = () => {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  return raw.endsWith('/api') ? raw : `${raw}/api`;
};

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('companyiq_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isAuthRoute = error.config?.url?.includes('/auth/login') || error.config?.url?.includes('/auth/register');
      if (!isAuthRoute) {
        localStorage.removeItem('companyiq_token');
      }
    }
    return Promise.reject(error);
  }
);

export const checkHealth = async () => {
  const { data } = await api.get('/health');
  return data;
};

export const authApi = {
  register: async (payload) => (await api.post('/auth/register', payload)).data,
  login: async (payload) => (await api.post('/auth/login', payload)).data,
  me: async () => (await api.get('/auth/me')).data,
  updateProfile: async (payload) => (await api.put('/auth/profile', payload)).data,
};

export const dashboardApi = {
  getStats: async () => (await api.get('/dashboard/stats')).data,
  getRecent: async () => (await api.get('/dashboard/recent')).data,
  getIntegrations: async () => (await api.get('/dashboard/integrations')).data,
};

export const researchApi = {
  startSingle: async (payload) => (await api.post('/research/single', payload)).data,
  getById: async (id) => (await api.get(`/research/${id}`)).data,
  getHistory: async (params) => (await api.get('/research/history', { params })).data,
  deleteById: async (id) => (await api.delete(`/research/${id}`)).data,
  rerunById: async (id) => (await api.post(`/research/${id}/rerun`)).data,
  startBatchCsv: async (formData) =>
    (
      await api.post('/research/batch', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data,
  getBatches: async () => (await api.get('/research/batches')).data,
  getBatchById: async (batchId) => (await api.get(`/research/batch/${batchId}`)).data,
  retryBatchItem: async (batchId, itemId) =>
    (await api.post(`/research/batch/${batchId}/retry/${itemId}`)).data,
  downloadBatchCsv: async (batchId) => {
    const response = await api.get(`/research/batch/${batchId}/export/csv`, {
      responseType: 'blob',
    });
    return response.data;
  },
};

export const exportApi = {
  downloadFile: async (id, format) => {
    const response = await api.get(`/export/${id}/${format}`, {
      responseType: 'blob',
    });
    return response.data;
  },
};

export const whatsappApi = {
  getStatus: async () => (await api.get('/whatsapp/status')).data,
  getMessages: async () => (await api.get('/whatsapp/messages')).data,
  previewSummary: async (reportId) => (await api.get(`/whatsapp/preview/${reportId}`)).data,
  sendSummary: async (payload) => (await api.post('/whatsapp/send', payload)).data,
  simulateIncoming: async (payload) => (await api.post('/whatsapp/simulator/message', payload)).data,
};

export default api;
