import { Link } from "react-router-dom";
import {
  BarChart3,
  GraduationCap,
  ShieldCheck,
  Users,
  ArrowUpRight,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CampusApiService, type AdminAttendanceSummary } from "../services/campusApi";

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<{
    student_count: number;
    faculty_count: number;
    attendance_record_count: number;
    academic_record_count: number;
  } | null>(null);
  const [attendance, setAttendance] = useState<AdminAttendanceSummary | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const api = new CampusApiService();
    Promise.all([api.adminDashboard(), api.adminAttendanceSummary()])
      .then(([dashboardData, attendanceData]) => {
        if (!active) return;
        setDashboard(dashboardData);
        setAttendance(attendanceData);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Unable to load institution analytics.");
      });
    return () => {
      active = false;
    };
  }, []);
  const displayedStats = [
    { title: "Students", value: dashboard ? String(dashboard.student_count) : "—", icon: Users, tone: "violet" },
    { title: "Faculty", value: dashboard ? String(dashboard.faculty_count) : "—", icon: GraduationCap, tone: "blue" },
    { title: "Attendance Records", value: dashboard ? String(dashboard.attendance_record_count) : "—", icon: BarChart3, tone: "pink" },
    { title: "Academic Records", value: dashboard ? String(dashboard.academic_record_count) : "—", icon: ShieldCheck, tone: "cyan" },
  ];
  return (
    <main className="role-dashboard">
      <header className="role-dashboard-header">
        <div>
          <span>ADMIN CONTROL CENTER</span>
          <h1>Institution overview</h1>
          <p>Monitor campus operations and manage CampusIQ resources.</p>
        </div>
        <div className="role-context-card">
          <small>INSTITUTION</small>
          <strong>CampusIQ</strong>
        </div>
      </header>
      <p className="attendance-sample-note">
        Demo dataset is stored in the configured CampusIQ database; institution metrics reflect persisted records.
      </p>
      {error && <p className="attendance-storage-warning" role="alert">{error}</p>}
      <section className="role-stat-grid" aria-label="Admin summary">
        {displayedStats.map(({ title, value, icon: Icon, tone }) => (
          <article className={`role-stat-card ${tone}`} key={title}>
            <span><Icon size={20} /></span>
            <div><p>{title}</p><strong>{value}</strong></div>
          </article>
        ))}
      </section>
      <section className="role-dashboard-grid">
        <article className="role-panel">
          <div className="role-panel-heading">
            <div><span>INSTITUTION ATTENDANCE</span><h2>Attendance summary</h2></div>
            <span className="panel-demo-tag">Live records</span>
          </div>
          {attendance ? (
            <div className="admin-attendance-summary">
              <div className="admin-attendance-kpis">
                <div><span>Overall attendance</span><strong>{attendance.attendance_percentage.toFixed(1)}%</strong></div>
                <div><span>Active shortage students</span><strong>{attendance.shortage_student_count}</strong></div>
              </div>
              {attendance.departments.length ? (
                <div className="attendance-chart admin-department-chart">
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={attendance.departments} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                      <CartesianGrid stroke="rgba(190,143,255,.12)" vertical={false} />
                      <XAxis dataKey="department_code" tick={{ fill: "#aa9fbc", fontSize: 10 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: "#aa9fbc", fontSize: 10 }} />
                      <Tooltip formatter={(value) => [`${value}%`, "Attendance"]} />
                      <Bar dataKey="attendance_percentage" fill="#ad82f6" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <p className="attendance-empty-copy">No department attendance records are available.</p>}
            </div>
          ) : <p className="attendance-empty-copy">Institution attendance analytics are loading.</p>}
        </article>
        <article className="role-panel">
          <div className="role-panel-heading"><div><span>QUICK ACTIONS</span><h2>Administration tools</h2></div></div>
          <div className="role-action-grid">
            <Link to="/admin/users"><Users size={18} /><span>Manage users</span><ArrowUpRight size={15} /></Link>
            <Link to="/admin/attendance"><BarChart3 size={18} /><span>Attendance overview</span><ArrowUpRight size={15} /></Link>
            <Link to="/admin/reports"><BarChart3 size={18} /><span>View reports</span><ArrowUpRight size={15} /></Link>
          </div>
        </article>
      </section>
    </main>
  );
}
