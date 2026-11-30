import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const api = axios.create({ baseURL: API_BASE_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Si el token expiró o ya no es válido, el backend responde 401. En ese caso
// se cierra la sesión local y se vuelve al inicio de sesión, en vez de dejar
// la aplicación abierta con todas las peticiones fallando.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const esLogin = String(error?.config?.url ?? '').includes('/auth/login');
    if (error?.response?.status === 401 && !esLogin) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('authUser');
      if (window.location.pathname !== '/login') window.location.assign('/login?sesion=expirada');
    }
    return Promise.reject(error);
  },
);
