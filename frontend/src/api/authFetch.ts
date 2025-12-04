import { API } from "./auth";
import { getAccess, setAccess } from "../store/authStore";
import { refresh } from "./auth";

export async function authFetch(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const token = getAccess();
  const run = async (t: string | null) => fetch(`${API}${path}`, {
    ...init,
    headers: { ...(init.headers || {}), ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    credentials: "include", // нужна кука для /auth/refresh
  });

  let res = await run(token);
  if (res.status !== 401 || !retry) return res;

  // пробуем обновить access
  try {
    const r = await refresh();
    setAccess(r.access_token);
    return run(r.access_token);
  } catch {
    setAccess(null);
    return res; // 401 — пусть интерфейс отправит на логин
  }
}