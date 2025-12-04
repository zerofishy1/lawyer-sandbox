import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getAccess } from "./store/authStore"; // см. пункт 2

export default function RequireAuth() {
  const loc = useLocation();
  const token = getAccess();                 // null, если не логинились или токен снесли
  return token ? <Outlet/> : <Navigate to="/login" replace state={{ from: loc }} />;
}   