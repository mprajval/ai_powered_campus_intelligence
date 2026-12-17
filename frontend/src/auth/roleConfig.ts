import type { Permission, Role } from "../types/auth";

export const rolePermissions: Record<Role, readonly Permission[]> = {
  STUDENT: [
    "view:student-dashboard",
    "view:attendance",
    "view:academics",
    "view:faculty",
    "view:documents",
    "view:career",
    "view:career-assessment",
    "view:evolution",
    "view:ai-assistant",
  ],
  FACULTY: [
    "view:faculty-dashboard",
    "view:attendance",
    "manage:attendance",
    "view:academics",
    "manage:academics",
    "view:faculty",
    "view:documents",
    "manage:documents",
    "view:ai-assistant",
  ],
  ADMIN: [
    "view:admin-dashboard",
    "view:attendance",
    "manage:attendance",
    "view:academics",
    "manage:academics",
    "view:faculty",
    "manage:faculty",
    "view:documents",
    "manage:documents",
    "manage:users",
    "view:reports",
    "manage:settings",
    "view:ai-assistant",
  ],
};

export function hasPermission(role: Role, permission: Permission) {
  return rolePermissions[role].includes(permission);
}

export function isRole(value: unknown): value is Role {
  return value === "STUDENT" || value === "FACULTY" || value === "ADMIN";
}
