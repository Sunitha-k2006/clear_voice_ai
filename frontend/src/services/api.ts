import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cv_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const isAuthAttempt = ['/auth/login', '/auth/register'].some((path) => err.config?.url?.includes(path));
    if (err.response?.status === 401 && !isAuthAttempt) {
      localStorage.removeItem('cv_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;
