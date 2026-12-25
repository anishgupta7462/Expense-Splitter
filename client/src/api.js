const API_BASE = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

export function getToken() {
  return localStorage.getItem("token");
}

export function setToken(token) {
  if (token) {
    localStorage.setItem("token", token);
  } else {
    localStorage.removeItem("token");
  }
}

export function getStoredUser() {
  const raw = localStorage.getItem("user");
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  if (user) {
    localStorage.setItem("user", JSON.stringify(user));
  } else {
    localStorage.removeItem("user");
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }
  return data;
}

export const api = {
  // Auth
  login: (payload) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  register: (payload) =>
    request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),

  // Groups
  getGroups: () => request("/groups"),
  createGroup: (name) =>
    request("/groups", { method: "POST", body: JSON.stringify({ name }) }),
  addGroupMember: (groupId, email) =>
    request(`/groups/${groupId}/members`, {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  // Expenses & Settlements
  getGroupLedger: (groupId) => request(`/expenses/group/${groupId}`),
  addExpense: (payload) =>
    request("/expenses", { method: "POST", body: JSON.stringify(payload) }),
  settleDebt: (payload) =>
    request("/expenses/settle", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};