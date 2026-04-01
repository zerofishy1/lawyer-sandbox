import { create } from "zustand";

import type { Permission } from "../auth/permissions";
import type { AuthUser } from "../auth/types";

interface AuthState {
  access: string | null;
  user: AuthUser | null;
  setSession: (access: string, user: AuthUser) => void;
  setAccess: (access: string | null) => void;
  setUser: (user: AuthUser | null) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  access: null,
  user: null,
  setSession: (access, user) => set({ access, user }),
  setAccess: (access) => set({ access }),
  setUser: (user) => set({ user }),
  clear: () => set({ access: null, user: null }),
}));

export const setSession = (access: string, user: AuthUser) => useAuthStore.getState().setSession(access, user);
export const setAccess = (access: string | null) => useAuthStore.getState().setAccess(access);
export const setUser = (user: AuthUser | null) => useAuthStore.getState().setUser(user);
export const clearAuth = () => useAuthStore.getState().clear();

export const getAccess = () => useAuthStore.getState().access;
export const getUser = () => useAuthStore.getState().user;
export const isAuth = () => !!useAuthStore.getState().access;
export const hasPermission = (permission: Permission) =>
  !!useAuthStore.getState().user?.permissions.includes(permission);
