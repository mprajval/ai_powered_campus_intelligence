export type Role = "STUDENT" | "FACULTY" | "ADMIN";

export type Permission =
  | "view:student-dashboard"
  | "view:faculty-dashboard"
  | "view:admin-dashboard"
  | "view:attendance"
  | "manage:attendance"
  | "view:academics"
  | "manage:academics"
  | "view:faculty"
  | "manage:faculty"
  | "view:documents"
  | "manage:documents"
  | "view:career"
  | "view:career-assessment"
  | "view:evolution"
  | "view:ai-assistant"
  | "manage:users"
  | "view:reports"
  | "manage:settings";

export interface CampusUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  details: string;
}
