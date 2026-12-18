import { Link } from "react-router-dom";
import {
  CalendarDays,
  ClipboardCheck,
  FileText,
  Users,
  ArrowUpRight,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "../auth/AuthContext";
import { CampusApiService, type FacultyClassAttendanceSummary } from "../services/campusApi";
import "./DashboardPage.css";

export default function FacultyDashboardPage() {
  const [classes, setClasses] = useState<Array<{ subject_id: string; class_id: string | null }>>([]);
  const [subjectNames, setSubjectNames] = useState<Record<string, string>>({});
  const [summaries, setSummaries] = useState<Array<{ classId: string; students: FacultyClassAttendanceSummary[] }>>([]);
  const [error, setError] = useState("");
  const { user } = useAuth();
  useEffect(() => {
    let active = true;
    const api = new CampusApiService();
    Promise.all([api.facultyAssignedClasses(), api.facultyAssignedSubjects()])
      .then(async ([assignments, subjects]) => {
        const validAssignments = assignments.filter((item): item is { subject_id: string; class_id: string } => Boolean(item.class_id));
        const classIds = [...new Set(validAssignments.map((item) => item.class_id))];
        const classSummaries = await Promise.all(
          classIds.map(async (classId) => ({
            classId,
            students: await api.facultyClassAttendanceSummary(classId),
          })),
        );
        if (!active) return;
        setClasses(validAssignments);
        setSubjectNames(Object.fromEntries(subjects.map((subject) => [subject.id, subject.name])));
        setSummaries(classSummaries);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Unable to load faculty dashboard data.");
      });
    return () => {
      active = false;
    };
  }, []);
  const distinctStudents = new Set(summaries.flatMap((item) => item.students.map((student) => student.student_id)));
  const attendanceRecords = summaries.reduce((count, item) => count + item.students.reduce((total, student) => total + student.total_count, 0), 0);
  const atRiskStudents = new Set(
    summaries.flatMap((item) => {
      const assignedSubjectIds = new Set(
        classes
          .filter((assignment) => assignment.class_id === item.classId)
          .map((assignment) => assignment.subject_id),
      );
      return item.students
        .filter((student) => student.subjects.some(
          (subject) => assignedSubjectIds.has(subject.subject_id) && subject.below_threshold,
        ))
        .map((student) => student.student_id);
    }),
  );
  const facultyAnimationPath = user?.role === "FACULTY"
    ? import.meta.env.DEV
      ? "/dist/images/sherubhaifaculty.mp4"
      : "/images/sherubhaifaculty.mp4"
    : null;
  const classChartData = summaries.map(({ classId, students }) => {
    const present = students.reduce((total, student) => total + student.attended_count, 0);
    const total = students.reduce((count, student) => count + student.total_count, 0);
    return { classId, attendance: total ? Math.round((present / total) * 1000) / 10 : 0 };
  });
  const liveStats = [
    { title: "Assigned Class/Subjects", value: String(classes.length), icon: CalendarDays, tone: "violet" },
    { title: "Enrolled Students", value: String(distinctStudents.size), icon: Users, tone: "blue" },
    { title: "Attendance Entries", value: String(attendanceRecords), icon: ClipboardCheck, tone: "pink" },
    { title: "Students Below Threshold", value: String(atRiskStudents.size), icon: FileText, tone: "cyan" },
  ];
  return (
    <main className="role-dashboard">
      <header className="role-dashboard-header">
        <div>
          <span>FACULTY WORKSPACE</span>
          <h1>Welcome back, {user?.name ?? "Faculty"}</h1>
          <p>Review assigned classes and attendance calculated from recorded sessions.</p>
        </div>
        <div className="role-context-card">
          <small>ASSIGNMENTS</small>
          <strong>{classes.length} class/subject pairs</strong>
        </div>
      </header>
      {facultyAnimationPath && (
        <section className="home-video-section" aria-label="Sheru Bhai faculty animation">
          <div className="home-video-frame">
            <video
              className="home-video"
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              aria-label="Sheru Bhai faculty teaching video"
            >
              <source src={facultyAnimationPath} type="video/mp4" />
            </video>
          </div>
        </section>
      )}
      <p className="attendance-sample-note">
        Demo dataset is stored in the configured CampusIQ database; attendance metrics are calculated from persisted records.
      </p>
      {error && <p className="attendance-storage-warning" role="alert">{error}</p>}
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
            <div><span>ASSIGNED CLASSES</span><h2>Attendance overview</h2></div>
          </div>
          {classChartData.length ? (
            <div className="attendance-chart">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={classChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid stroke="rgba(190,143,255,.12)" vertical={false} />
                  <XAxis dataKey="classId" tick={{ fill: "#aa9fbc", fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#aa9fbc", fontSize: 10 }} />
                  <Tooltip formatter={(value) => [`${value}%`, "Attendance"]} />
                  <Bar dataKey="attendance" fill="#ad82f6" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="attendance-empty-copy">No attendance records are available for assigned classes.</p>}
          <div className="schedule-rows">
            {classes.map((assignment) => (
              <div className="schedule-row" key={`${assignment.class_id}-${assignment.subject_id}`}>
                <time>{assignment.class_id}</time>
                <div><strong>{subjectNames[assignment.subject_id] ?? "Assigned subject"}</strong><p>Live class attendance summary</p></div>
                <span>Assigned</span>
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
