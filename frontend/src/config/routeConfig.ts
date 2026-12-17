import type { Permission, Role } from "../types/auth";

export interface CampusRouteConfig {
  path: string;
  title: string;
  roles: readonly Role[];
  permission?: Permission;
}

export const campusRoutes: readonly CampusRouteConfig[] = [
  { path: "/dashboard", title: "Dashboard", roles: ["STUDENT", "FACULTY", "ADMIN"] },
  { path: "/attendance", title: "Attendance", roles: ["STUDENT"], permission: "view:attendance" },
  { path: "/academics", title: "Academics", roles: ["STUDENT"], permission: "view:academics" },
  { path: "/faculty", title: "Faculty Directory", roles: ["STUDENT"], permission: "view:faculty" },
  { path: "/documents", title: "Documents", roles: ["STUDENT", "FACULTY", "ADMIN"], permission: "view:documents" },
  { path: "/career", title: "Career Hub", roles: ["STUDENT"], permission: "view:career" },
  { path: "/career/assessment", title: "Career Assessment", roles: ["STUDENT"], permission: "view:career-assessment" },
  { path: "/engineer-evolution", title: "Engineer Evolution", roles: ["STUDENT"], permission: "view:evolution" },
  { path: "/sheru", title: "Sheru Bhai AI", roles: ["STUDENT", "FACULTY", "ADMIN"], permission: "view:ai-assistant" },
  { path: "/faculty/classes", title: "Assigned Classes", roles: ["FACULTY"], permission: "view:academics" },
  { path: "/faculty/students", title: "Student Lists", roles: ["FACULTY"], permission: "view:faculty" },
  { path: "/faculty/attendance", title: "Attendance Management", roles: ["FACULTY"], permission: "manage:attendance" },
  { path: "/faculty/records", title: "Academic Records", roles: ["FACULTY"], permission: "manage:academics" },
  { path: "/faculty/profile", title: "Faculty Profile", roles: ["FACULTY"], permission: "view:faculty" },
  { path: "/admin/users", title: "User Management", roles: ["ADMIN"], permission: "manage:users" },
  { path: "/admin/students", title: "Student Management", roles: ["ADMIN"], permission: "manage:users" },
  { path: "/admin/faculty", title: "Faculty Management", roles: ["ADMIN"], permission: "manage:faculty" },
  { path: "/admin/attendance", title: "Institution Attendance", roles: ["ADMIN"], permission: "manage:attendance" },
  { path: "/admin/academics", title: "Academic Management", roles: ["ADMIN"], permission: "manage:academics" },
  { path: "/admin/documents", title: "Document Management", roles: ["ADMIN"], permission: "manage:documents" },
  { path: "/admin/reports", title: "Reports and Analytics", roles: ["ADMIN"], permission: "view:reports" },
  { path: "/admin/settings", title: "System Settings", roles: ["ADMIN"], permission: "manage:settings" },
];
