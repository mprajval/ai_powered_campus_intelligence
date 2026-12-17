import { Link } from "react-router-dom";
import {
  CalendarDays,
  ClipboardCheck,
  FileText,
  Users,
  ArrowUpRight,
} from "lucide-react";
import { DemoDataBanner } from "../components/common/StatePanels";
import { useEffect, useState } from "react";
import { CampusApiService } from "../services/campusApi";

const stats = [
  { title: "Assigned Classes", value: "6", icon: CalendarDays, tone: "violet" },
  { title: "Active Students", value: "248", icon: Users, tone: "blue" },
  { title: "Attendance Entries", value: "18", icon: ClipboardCheck, tone: "pink" },
  { title: "Documents", value: "32", icon: FileText, tone: "cyan" },
];

export default function FacultyDashboardPage() {
  const [classes, setClasses] = useState<Array<{ subject_id: string; class_id: string | null }>>([]);
  useEffect(() => {
    new CampusApiService().facultyAssignedClasses().then(setClasses).catch(() => setClasses([]));
  }, []);
  const liveStats = [
    { title: "Assigned Classes", value: String(classes.length), icon: CalendarDays, tone: "violet" },
    stats[1], stats[2], stats[3],
  ];
  return (
    <main className="role-dashboard">
      <header className="role-dashboard-header">
        <div>
          <span>FACULTY WORKSPACE</span>
          <h1>Welcome back, Dr. Rao</h1>
          <p>Manage today’s teaching and student activities.</p>
        </div>
        <div className="role-context-card">
          <small>DEPARTMENT</small>
          <strong>Computer Science</strong>
        </div>
      </header>
      <DemoDataBanner />
      <section className="role-stat-grid" aria-label="Faculty summary">
        {liveStats.map(({ title, value, icon: Icon, tone }) => (
          <article className={`role-stat-card ${tone}`} key={title}>
            <span><Icon size={20} /></span>
            <div><p>{title}</p><strong>{value}</strong></div>
          </article>
        ))}
      </section>
      <section className="role-dashboard-grid">
        <article className="role-panel">
          <div className="role-panel-heading">
            <div><span>TODAY’S CLASSES</span><h2>Teaching schedule</h2></div>
          </div>
          <div className="schedule-rows">
            {[
              ["09:30 AM", "Database Management", "CSE 3A · Lab 2"],
              ["11:30 AM", "Artificial Intelligence", "CSE 5A · Room 304"],
              ["02:00 PM", "Project Review", "CSE 7A · Seminar Hall"],
            ].map(([time, title, location]) => (
              <div className="schedule-row" key={title}>
                <time>{time}</time><div><strong>{title}</strong><p>{location}</p></div>
                <span>Demo</span>
              </div>
            ))}
          </div>
        </article>
        <article className="role-panel">
          <div className="role-panel-heading"><div><span>QUICK ACTIONS</span><h2>Faculty tools</h2></div></div>
          <div className="role-action-grid">
            <Link to="/faculty/attendance"><ClipboardCheck size={18} /><span>Record attendance</span><ArrowUpRight size={15} /></Link>
            <Link to="/faculty/students"><Users size={18} /><span>Open student lists</span><ArrowUpRight size={15} /></Link>
            <Link to="/faculty/records"><FileText size={18} /><span>Academic records</span><ArrowUpRight size={15} /></Link>
          </div>
        </article>
      </section>
    </main>
  );
}
