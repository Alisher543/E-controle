// src/api/http.ts
import axios from "axios";
import { getAccessToken, setAccessToken } from "./auth";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000",
});

// Подставляем токен во все запросы
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Если получили 401 — выкидываем токен
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      setAccessToken(null);
      // можно ещё сделать window.location = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;
