import api from "./api";

const authApi = {
  register: (email, password) =>
    api.post("/auth/register", { email, password }),

  login: (email, password) => api.post("/auth/login", { email, password }),

  logout: () => api.post("/auth/logout"),

  refresh: () => api.post("/auth/refresh"),
};

export default authApi;
