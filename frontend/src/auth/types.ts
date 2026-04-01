import type { Permission, Role } from "./permissions";

export type AccountRole = Exclude<Role, "guest">;

export interface AuthUser {
  id: number;
  username: string;
  role: AccountRole;
  permissions: Permission[];
  created_at: string;
}
