import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || "";

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  if (config.url?.startsWith("/admin")) {
    const password = sessionStorage.getItem("adminPassword");

    if (password) {
      config.headers["x-admin-password"] = password;
    }
  }

  return config;
});

export default api;
