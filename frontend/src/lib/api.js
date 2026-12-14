const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? "http://127.0.0.1:8000/api/v1" : "")
).replace(/\/$/, "");
const SESSION_KEY = "ua_demo_session";

function readSession() {
  const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  const serialized = JSON.stringify(session);
  if (localStorage.getItem(SESSION_KEY)) localStorage.setItem(SESSION_KEY, serialized);
  else if (sessionStorage.getItem(SESSION_KEY)) sessionStorage.setItem(SESSION_KEY, serialized);
}

async function parseResponse(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail =
      body.detail ??
      Object.entries(body)
        .map(([field, value]) => `${field}: ${Array.isArray(value) ? value.join(", ") : value}`)
        .join(" ");
    const error = new Error(detail || "The server could not complete this request.");
    error.status = response.status;
    error.body = body;
    throw error;
  }
  return body;
}

export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) {
    throw new Error("API is not configured. Set VITE_API_BASE_URL to the deployed Django API URL.");
  }
  const { _retry = false, ...requestOptions } = options;
  const session = readSession();
  const headers = new Headers(requestOptions.headers);
  if (requestOptions.body && !(requestOptions.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  if (session?.tokens?.access) headers.set("Authorization", `Bearer ${session.tokens.access}`);

  const response = await fetch(`${API_BASE_URL}${path}`, { ...requestOptions, headers });
  if (response.status === 401 && !_retry && session?.tokens?.refresh && !path.includes("/auth/")) {
    const refreshResponse = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: session.tokens.refresh }),
    });
    if (refreshResponse.ok) {
      const refreshed = await refreshResponse.json();
      const refreshedSession = {
        ...session,
        tokens: { ...session.tokens, access: refreshed.access },
      };
      saveSession(refreshedSession);
      return apiRequest(path, { ...requestOptions, _retry: true });
    }
    const expired = new Error("Your session has expired. Please log out and sign in again.");
    expired.status = 401;
    throw expired;
  }
  return parseResponse(response);
}

export function apiGet(path) {
  return apiRequest(path);
}

export function apiPost(path, body) {
  return apiRequest(path, { method: "POST", body: JSON.stringify(body) });
}

export function apiPatch(path, body) {
  return apiRequest(path, { method: "PATCH", body: JSON.stringify(body) });
}

export function apiUpload(path, formData) {
  return apiRequest(path, { method: "POST", body: formData });
}

export function apiLogin(email, password) {
  return apiPost("/auth/login/", { email, password });
}

export function apiRegister({ fullName, email, mobile, password }) {
  return apiPost("/auth/register/", {
    full_name: fullName,
    email,
    phone: mobile,
    password,
  });
}

export function apiBaseUrl() {
  return API_BASE_URL;
}
