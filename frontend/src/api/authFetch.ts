import type { AuthUser } from "../auth/types";
import { clearAuth, getAccess, setAccess, setUser } from "../store/authStore";

const API = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:4000";

async function refreshAccess(): Promise<string> {
  const r = await fetch(`${API}/auth/refresh`, { method: "POST", credentials: "include" });
  if (!r.ok) throw new Error("refresh failed");
  const data = (await r.json()) as { access_token: string };
  return data.access_token;
}

async function fetchMe(accessToken: string): Promise<AuthUser> {
  const r = await fetch(`${API}/auth/me`, {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
    credentials: "include",
  });
  if (!r.ok) throw new Error("me failed");
  return (await r.json()) as AuthUser;
}

export async function authFetch(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const token = getAccess();
  const run = async (t: string | null) =>
    fetch(`${API}${path}`, {
      ...init,
      headers: { ...(init.headers || {}), ...(t ? { Authorization: `Bearer ${t}` } : {}) },
      credentials: "include",
    });

  let res = await run(token);
  if (res.status !== 401 || !retry) return res;

  try {
    const newAccess = await refreshAccess();
    setAccess(newAccess);

    try {
      const currentUser = await fetchMe(newAccess);
      setUser(currentUser);
    } catch {
      // пользовательские данные не критичны для повторного запроса
    }

    res = await run(newAccess);
    return res;
  } catch {
    clearAuth();
    return res;
  }
}
