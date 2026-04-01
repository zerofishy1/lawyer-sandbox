import type { AccountRole, AuthUser } from "../auth/types";
import { authFetch } from "./authFetch";

export const API = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:4000";

export type LoginResponse = {
  access: { access_token: string; token_type: "bearer" };
  user: AuthUser;
};

export async function register(username: string, password: string) {
  const r = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
    credentials: "include",
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || "register failed");
  return data as AuthUser;
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  const r = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
    credentials: "include",
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || "login failed");
  return data as LoginResponse;
}

export async function refresh() {
  const r = await fetch(`${API}/auth/refresh`, { method: "POST", credentials: "include" });
  if (!r.ok) throw new Error("refresh failed");
  return (await r.json()) as { access_token: string };
}

export async function logout() {
  await fetch(`${API}/auth/logout`, { method: "POST", credentials: "include" });
}

export async function me(): Promise<AuthUser> {
  const r = await authFetch(`/auth/me`);
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || "me failed");
  return data as AuthUser;
}

export async function listUsers(): Promise<AuthUser[]> {
  const r = await authFetch(`/auth/users`);
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || "list users failed");
  return (data || []) as AuthUser[];
}

export async function updateUserRole(userId: number, role: AccountRole): Promise<AuthUser> {
  const r = await authFetch(`/auth/users/${userId}/role`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role }),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || "update role failed");
  return data as AuthUser;
}
