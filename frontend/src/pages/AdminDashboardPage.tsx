import { Link } from "react-router-dom";
import {
  BarChart3,
  Building2,
  GraduationCap,
  ShieldCheck,
  Users,
  ArrowUpRight,
} from "lucide-react";
import { DemoDataBanner } from "../components/common/StatePanels";
import { useEffect, useState } from "react";
import { CampusApiService } from "../services/campusApi";

const stats = [
  { title: "Students", value: "1,248", icon: Users, tone: "violet" },
  { title: "Faculty", value: "96", icon: GraduationCap, tone: "blue" },
  { title: "Departments", value: "8", icon: Building2, tone: "pink" },
  { title: "System Health", value: "98%", icon: ShieldCheck, tone: "cyan" },
];

export default function AdminDashboardPage() {
  const [liveStats, setLiveStats] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    new CampusApiService().adminDashboard().then(setLiveStats).catch(() => setLiveStats(null));
  }, []);
  const displayedStats = liveStats ? [
    { title: "Students", value: String(liveStats.student_count), icon: Users, tone: "violet" },
    { title: "Faculty", value: String(liveStats.faculty_count), icon: GraduationCap, tone: "blue" },
    { title: "Attendance Records", value: String(liveStats.attendance_record_count), icon: BarChart3, tone: "pink" },
    { title: "Academic Records", value: String(liveStats.academic_record_count), icon: ShieldCheck, tone: "cyan" },
  ] : stats;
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
          <strong>NHCE Bengaluru</strong>
        </div>
      </header>
      <DemoDataBanner />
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
            <div><span>INSTITUTION HEALTH</span><h2>Attendance and academic status</h2></div>
            <span className="panel-demo-tag">Demo analytics</span>
          </div>
          <div className="institution-metrics">
            <div><span>Overall attendance</span><strong>88%</strong><div><i style={{ width: "88%" }} /></div></div>
            <div><span>Result submission</span><strong>72%</strong><div><i style={{ width: "72%" }} /></div></div>
            <div><span>Document completeness</span><strong>91%</strong><div><i style={{ width: "91%" }} /></div></div>
          </div>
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
