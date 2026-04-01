export const PERMISSIONS = {
  DOCUMENT_CREATE: "documents:create",
  DOCUMENT_READ: "documents:read",
  DOCUMENT_UPDATE: "documents:update",
  DOCUMENT_DELETE: "documents:delete",
  DOCUMENT_ANALYZE: "documents:analyze",
  DOCUMENT_DOWNLOAD: "documents:download",
  USER_ROLE_MANAGE: "users:manage_roles",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
export type Role = "guest" | "user" | "manager" | "admin";
