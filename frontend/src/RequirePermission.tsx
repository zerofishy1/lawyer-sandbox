import { Navigate, Outlet, useLocation } from "react-router-dom";

import type { Permission } from "./auth/permissions";
import { useAuthStore } from "./store/authStore";

type Props = { permission: Permission };

export default function RequirePermission({ permission }: Props) {
  const location = useLocation();
  const access = useAuthStore((s) => s.access);
  const hasAccess = useAuthStore((s) => !!s.user?.permissions.includes(permission));

  if (!access) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (!hasAccess) {
    return <Navigate to="/forbidden" replace state={{ from: location }} />;
  }
  return <Outlet />;
}
