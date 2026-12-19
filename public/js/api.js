const TOKEN_KEY = "chisyan_token";
const BOOT_KEY = "chisyan_boot_id";

export function getToken() {
  try { return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || ""; }
  catch { return ""; }
}

export function getStoredBootId() {
  try { return sessionStorage.getItem(BOOT_KEY) || localStorage.getItem(BOOT_KEY) || ""; }
  catch { return ""; }
}

export function saveAuth(token, bootId) {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(TOKEN_KEY, token);
    if (bootId) {
      sessionStorage.setItem(BOOT_KEY, bootId);
      localStorage.setItem(BOOT_KEY, bootId);
    }
  } catch {}
}

export function clearAuth() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(BOOT_KEY);
    localStorage.removeItem(BOOT_KEY);
  } catch {}
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(path, {
      method: options.method || "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: ctrl.signal,
    });
    clearTimeout(timeout);
    let data = {};
    try { data = await res.json(); } catch {}
    return { ok: res.ok, status: res.status, data };
  } catch {
    clearTimeout(timeout);
    return { ok: false, status: 0, data: {} };
  }
}

export const api = {
  ping: () => request("/api/ping"),
  auth: (pin) => request("/api/auth", { method: "POST", body: { pin } }),
  logout: () => request("/api/logout", { method: "POST" }),
  live: () => request("/api/live"),
  history: (range = "24h") => request(`/api/history?range=${encodeURIComponent(range)}`),
  alerts: () => request("/api/alerts"),
  getSettings: () => request("/api/settings"),
  saveSettings: (payload) => request("/api/settings", { method: "PUT", body: payload }),
  control: (payload) => request("/api/control", { method: "POST", body: payload }),
  loadSimulatedSample: () => request("/api/data/simulate-sample", { method: "POST" }),
  clearSimulated: () => request("/api/data/simulated", { method: "DELETE" }),
};
