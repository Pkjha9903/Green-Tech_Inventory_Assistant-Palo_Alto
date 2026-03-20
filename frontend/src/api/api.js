/**
 * API helper — all backend calls go through here.
 * Uses Vite's dev proxy so we just call /api/...
 */
import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
  timeout: 30000,
});

// ── Auth interceptor: attach JWT to every request ──────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor: handle 401 → redirect to login ──────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      // Only redirect if not already on auth page
      if (!window.location.pathname.startsWith("/login") && !window.location.pathname.startsWith("/signup")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

/* ── Auth ───────────────────────────────────────────────────────── */

export const registerUser = (data) =>
  api.post("/auth/register", data).then((r) => r.data);

export const loginUser = (data) =>
  api.post("/auth/login", data).then((r) => r.data);

export const getMe = () =>
  api.get("/auth/me").then((r) => r.data);

/* ── Inventory ──────────────────────────────────────────────────── */

export const getItems = (params = {}) =>
  api.get("/inventory/", { params }).then((r) => r.data);

export const getItem = (id) =>
  api.get(`/inventory/${id}`).then((r) => r.data);

export const createItem = (data) =>
  api.post("/inventory/", data).then((r) => r.data);

export const updateItem = (id, data) =>
  api.put(`/inventory/${id}`, data).then((r) => r.data);

export const updateQuantity = (id, change) =>
  api.patch(`/inventory/${id}/quantity`, { change }).then((r) => r.data);

export const deleteItem = (id) =>
  api.delete(`/inventory/${id}`).then((r) => r.data);

export const getShelves = () =>
  api.get("/inventory/shelves").then((r) => r.data);

export const getHistory = (limit = 50) =>
  api.get("/inventory/history", { params: { limit } }).then((r) => r.data);

/* ── Dashboard ──────────────────────────────────────────────────── */

export const getStats = () =>
  api.get("/dashboard/stats").then((r) => r.data);

export const getInsights = () =>
  api.get("/dashboard/insights").then((r) => r.data);

export const getCharts = () =>
  api.get("/dashboard/charts").then((r) => r.data);

/* ── AI ─────────────────────────────────────────────────────────── */

export const parseText = (text) =>
  api.post("/ai/parse", { text }).then((r) => r.data);

export const confirmAI = (data) =>
  api.post("/ai/confirm", data).then((r) => r.data);

export const confirmBatch = (items, mode = "merge") =>
  api.post("/ai/confirm-batch", { items, mode }).then((r) => r.data);

export const analyzeImage = async (formData) => {
  const token = localStorage.getItem("token");
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  
  const res = await fetch("/api/ai/analyze-image", {
    method: "POST",
    body: formData,
    headers,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw { response: { data: err } };
  }
  return res.json();
};

export default api;
