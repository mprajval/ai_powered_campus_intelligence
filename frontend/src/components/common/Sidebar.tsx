import { NavLink } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import type { Role } from "../../types/auth";
import {
  LayoutDashboard,
  CalendarDays,
  BookOpen,
  Users,
  FolderOpen,
  BriefcaseBusiness,
  Sparkles,
  PawPrint,
  Settings,
  LogOut,
  GraduationCap,
  UserCog,
  BarChart3,
  Building2,
  ClipboardList,
} from "lucide-react";

const groupsByRole: Record<Role, Array<{ title: string; links: Array<{ name: string; path: string; icon: typeof LayoutDashboard }> }>> = {
  STUDENT: [
    { title: "WORKSPACE", links: [{ name: "Dashboard", path: "/dashboard", icon: LayoutDashboard }] },
    { title: "CAMPUS LIFE", links: [
      { name: "Attendance", path: "/attendance", icon: CalendarDays },
      { name: "Academics", path: "/academics", icon: BookOpen },
      { name: "Faculty", path: "/faculty", icon: Users },
      { name: "Resources", path: "/documents", icon: FolderOpen },
    ] },
    { title: "YOUR GROWTH", links: [
      { name: "Career Hub", path: "/career", icon: BriefcaseBusiness },
      { name: "Engineer Evolution", path: "/engineer-evolution", icon: Sparkles },
      { name: "Sheru Bhai", path: "/sheru", icon: PawPrint },
    ] },
  ],
  FACULTY: [
    { title: "WORKSPACE", links: [{ name: "Dashboard", path: "/dashboard", icon: LayoutDashboard }] },
    { title: "TEACHING", links: [
      { name: "Assigned Classes", path: "/faculty/classes", icon: GraduationCap },
      { name: "Student Lists", path: "/faculty/students", icon: Users },
      { name: "Attendance", path: "/faculty/attendance", icon: ClipboardList },
    ] },
    { title: "ACADEMICS", links: [
      { name: "Academic Records", path: "/faculty/records", icon: BookOpen },
      { name: "Documents", path: "/documents", icon: FolderOpen },
      { name: "Sheru Bhai", path: "/sheru", icon: PawPrint },
      { name: "My Profile", path: "/faculty/profile", icon: UserCog },
    ] },
  ],
  ADMIN: [
    { title: "WORKSPACE", links: [{ name: "Dashboard", path: "/dashboard", icon: LayoutDashboard }] },
    { title: "MANAGEMENT", links: [
      { name: "Users", path: "/admin/users", icon: UserCog },
      { name: "Students", path: "/admin/students", icon: Users },
      { name: "Faculty", path: "/admin/faculty", icon: GraduationCap },
      { name: "Attendance", path: "/admin/attendance", icon: ClipboardList },
    ] },
    { title: "INSTITUTION", links: [
      { name: "Academics", path: "/admin/academics", icon: BookOpen },
      { name: "Documents", path: "/admin/documents", icon: FolderOpen },
      { name: "Reports", path: "/admin/reports", icon: BarChart3 },
      { name: "System Settings", path: "/admin/settings", icon: Building2 },
      { name: "Sheru Bhai", path: "/sheru", icon: PawPrint },
    ] },
  ],
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const groups = groupsByRole[user?.role ?? "STUDENT"];

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <GraduationCap size={25} />
        </div>

        <div className="brand-name">
          <h2>Campus<span>IQ</span></h2>
          <p>AI POWERED CAMPUS</p>
        </div>
      </div>

      <div className="sidebar-divider" />

      <nav className="side-navigation">
        {groups.map((group) => (
          <div className="side-group" key={group.title}>
            <p className="side-heading">{group.title}</p>

            {group.links.map((link) => {
              const Icon = link.icon;

              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  className={({ isActive }) =>
                    `side-link ${isActive ? "selected" : ""}`
                  }
                >
                  <Icon size={19} />
                  <span>{link.name}</span>

                  {link.name === "Sheru Bhai" && (
                    <span className="ai-tag">AI</span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="campus-promo">
          <div className="promo-visual">🏫</div>
          <h4>Your Campus</h4>
          <p>Smarter with AI ✨</p>
        </div>

        {user?.role === "ADMIN" && (
          <NavLink to="/admin/settings" className="side-link">
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>
        )}

        <button className="side-link signout" onClick={logout}>
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
