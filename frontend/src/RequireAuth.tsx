import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "./store/authStore";

export default function RequireAuth() {
  const loc = useLocation();
  const token = useAuthStore((s) => s.access);
  return token ? <Outlet /> : <Navigate to="/login" replace state={{ from: loc }} />;
}   
