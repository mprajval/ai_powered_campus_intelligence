import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "./layouts/DashboardLayout";
import { RequireRole } from "./auth/RequireRole";
import RoleDashboardPage from "./pages/RoleDashboardPage";
import AttendancePage from "./pages/AttendancePage";
import FacultyAttendancePage from "./pages/FacultyAttendancePage";
import CareerHubPage from "./pages/CareerHubPage";
import CareerAssessmentPage from "./pages/CareerAssessmentPage";
import EngineerEvolutionPage from "./pages/EngineerEvolutionPage";
import LoginPage from "./pages/LoginPage";
import UnauthorizedPage from "./pages/UnauthorizedPage";
import WorkspacePage from "./pages/WorkspacePage";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route element={<RequireRole />}>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<RoleDashboardPage />} />

          <Route element={<RequireRole roles={["STUDENT"]} permission="view:attendance" />}>
            <Route path="/attendance" element={<AttendancePage />} />
          </Route>
          <Route element={<RequireRole roles={["STUDENT"]} permission="view:academics" />}>
            <Route path="/academics" element={<WorkspacePage variant="academics" />} />
          </Route>
          <Route element={<RequireRole roles={["STUDENT"]} permission="view:faculty" />}>
            <Route path="/faculty" element={<WorkspacePage variant="faculty-directory" />} />
          </Route>
          <Route element={<RequireRole roles={["STUDENT"]} />}>
            <Route path="/career" element={<CareerHubPage />} />
            <Route path="/career/assessment" element={<CareerAssessmentPage />} />
            <Route path="/engineer-evolution" element={<EngineerEvolutionPage />} />
          </Route>
          <Route element={<RequireRole roles={["STUDENT", "FACULTY", "ADMIN"]} />}>
            <Route path="/sheru" element={<WorkspacePage variant="sheru" />} />
          </Route>

          <Route element={<RequireRole roles={["STUDENT", "FACULTY", "ADMIN"]} permission="view:documents" />}>
            <Route path="/documents" element={<WorkspacePage variant="documents" />} />
          </Route>

          <Route element={<RequireRole roles={["FACULTY"]} />}>
            <Route path="/faculty/classes" element={<WorkspacePage variant="faculty-classes" />} />
            <Route path="/faculty/students" element={<WorkspacePage variant="faculty-students" />} />
            <Route path="/faculty/attendance" element={<FacultyAttendancePage />} />
            <Route path="/faculty/records" element={<WorkspacePage variant="faculty-records" />} />
            <Route path="/faculty/profile" element={<WorkspacePage variant="faculty-profile" />} />
          </Route>

          <Route element={<RequireRole roles={["ADMIN"]} />}>
            <Route path="/admin/dashboard" element={<Navigate to="/dashboard" replace />} />
            <Route path="/admin/users" element={<WorkspacePage variant="admin-users" />} />
            <Route path="/admin/students" element={<WorkspacePage variant="admin-students" />} />
            <Route path="/admin/faculty" element={<WorkspacePage variant="admin-faculty" />} />
            <Route path="/admin/attendance" element={<WorkspacePage variant="admin-attendance" />} />
            <Route path="/admin/academics" element={<WorkspacePage variant="admin-academics" />} />
            <Route path="/admin/documents" element={<WorkspacePage variant="admin-documents" />} />
            <Route path="/admin/reports" element={<WorkspacePage variant="admin-reports" />} />
            <Route path="/admin/settings" element={<WorkspacePage variant="admin-settings" />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
