import { useAuth } from "../auth/AuthContext";
import DashboardPage from "./DashboardPage";
import FacultyDashboardPage from "./FacultyDashboardPage";
import AdminDashboardPage from "./AdminDashboardPage";

export default function RoleDashboardPage() {
  const { user } = useAuth();
  if (user?.role === "FACULTY") return <FacultyDashboardPage />;
  if (user?.role === "ADMIN") return <AdminDashboardPage />;
  return <DashboardPage />;
}
