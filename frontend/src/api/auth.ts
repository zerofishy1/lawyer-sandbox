export const API = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:4000";

export async function register(username: string, password: string) {
  const r = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
    credentials: "include", // чтобы сохранить refresh-куку
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || "register failed");
  return data;
}

export async function login(username: string, password: string) {
  const r = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
    credentials: "include", // refresh-кука
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || "login failed");
  return data as { access: { access_token: string }, user: any };
}

export async function refresh() {
  const r = await fetch(`${API}/auth/refresh`, { method: "POST", credentials: "include" });
  if (!r.ok) throw new Error("refresh failed");
  return (await r.json()) as { access_token: string };
}

export async function logout() {
  await fetch(`${API}/auth/logout`, { method: "POST", credentials: "include" });
}