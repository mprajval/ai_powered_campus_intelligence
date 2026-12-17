import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { Permission, Role } from "../types/auth";
import { useAuth } from "./AuthContext";
import { hasPermission } from "./roleConfig";

interface RequireRoleProps {
  roles?: readonly Role[];
  permission?: Permission;
  redirectTo?: string;
}

export function RequireRole({
  roles,
  permission,
  redirectTo = "/unauthorized",
}: RequireRoleProps) {
  const { user, isAuthenticated, isRestoring } = useAuth();
  const location = useLocation();

  if (isRestoring) {
    return <div className="state-panel" role="status"><p>Restoring your CampusIQ session...</p></div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!user) return <Navigate to="/login" replace />;

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={redirectTo} replace />;
  }

  if (permission && !hasPermission(user.role, permission)) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}
