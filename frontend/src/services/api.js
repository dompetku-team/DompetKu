import axios from 'axios';

const api = axios.create({
  baseURL: '',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach JWT Token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register' && currentPath !== '/') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Helper for generating UUID idempotency keys
export const generateIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const authApi = {
  login: async (credentials) => {
    const res = await api.post('/api/auth/login', credentials);
    return res.data;
  },
  register: async (userData) => {
    const res = await api.post('/api/auth/register', userData);
    return res.data;
  },
  setPin: async ({ pin, old_pin }) => {
    const res = await api.post('/api/auth/pin', { pin, old_pin: old_pin || undefined });
    return res.data;
  },
};

export const profileApi = {
  getProfile: async () => {
    const res = await api.get('/api/me');
    return res.data;
  },
  updateProfile: async (data) => {
    const res = await api.patch('/api/me', data);
    return res.data;
  },
  changePassword: async ({ old_password, new_password }) => {
    const res = await api.post('/api/me/password', { old_password, new_password });
    return res.data;
  },
};

export const walletApi = {
  getBalance: async () => {
    const res = await api.get('/api/wallet/balance');
    return res.data;
  },
  topup: async ({ amount, idempotencyKey }) => {
    const key = idempotencyKey || generateIdempotencyKey();
    const res = await api.post(
      '/api/wallet/topup',
      { amount: Number(amount) },
      { headers: { 'Idempotency-Key': key } }
    );
    return res.data;
  },
  transfer: async ({ to_wallet_number, amount, pin, description, idempotencyKey }) => {
    const key = idempotencyKey || generateIdempotencyKey();
    const res = await api.post(
      '/api/wallet/transfer',
      {
        to_wallet_number,
        amount: Number(amount),
        pin,
        description: description || undefined,
      },
      { headers: { 'Idempotency-Key': key } }
    );
    return res.data;
  },
  pay: async ({ merchant_code, amount, pin, note, idempotencyKey }) => {
    const key = idempotencyKey || generateIdempotencyKey();
    const res = await api.post(
      '/api/wallet/pay',
      {
        merchant_code,
        amount: Number(amount),
        pin,
        note: note || undefined,
      },
      { headers: { 'Idempotency-Key': key } }
    );
    return res.data;
  },
  lookup: async (walletNumber) => {
    const res = await api.get(`/api/wallet/lookup/${walletNumber}`);
    return res.data;
  },
  getLimit: async () => {
    const res = await api.get('/api/wallet/limit');
    return res.data;
  },
  getSummary: async (days = 7) => {
    const res = await api.get('/api/wallet/summary', { params: { days } });
    return res.data;
  },
  getTransactions: async ({ page = 1, limit = 10, type, from, to, q } = {}) => {
    const params = { page, limit };
    if (type && type !== 'ALL') params.type = type;
    if (from) params.from = from;
    if (to) params.to = to;
    if (q) params.q = q;

    const res = await api.get('/api/wallet/transactions', { params });
    return res.data;
  },
  getTransactionDetail: async (id) => {
    const res = await api.get(`/api/wallet/transactions/${id}`);
    return res.data;
  },
  exportCsv: async () => {
    const res = await api.get('/api/wallet/transactions/export.csv', {
      responseType: 'blob',
    });
    return res.data;
  },
};

export const merchantApi = {
  getMerchants: async () => {
    const res = await api.get('/api/merchants');
    return res.data;
  },
};

export const contactApi = {
  getContacts: async () => {
    const res = await api.get('/api/contacts');
    return res.data;
  },
  addContact: async ({ wallet_number, alias }) => {
    const res = await api.post('/api/contacts', { wallet_number, alias: alias || undefined });
    return res.data;
  },
  deleteContact: async (id) => {
    const res = await api.delete(`/api/contacts/${id}`);
    return res.data;
  },
};

export const healthApi = {
  getHealth: async () => {
    const res = await api.get('/health');
    return res.data;
  },
};

export default api;
