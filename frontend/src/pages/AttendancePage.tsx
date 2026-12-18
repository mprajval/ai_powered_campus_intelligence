import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BellRing,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  Mail,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  CampusApiService,
  type AttendanceAlert,
  type FacultyAttendanceEmail,
  type AttendanceSummary,
  type ParentContact,
  type StudentAttendanceHistoryItem,
} from "../services/campusApi";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function AttendancePage() {
  const api = useMemo(() => new CampusApiService(), []);
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [alerts, setAlerts] = useState<AttendanceAlert[]>([]);
  const [history, setHistory] = useState<StudentAttendanceHistoryItem[]>([]);
  const [facultyEmails, setFacultyEmails] = useState<FacultyAttendanceEmail[]>([]);
  const [parentContact, setParentContact] = useState<ParentContact>({
    parent_name: null,
    parent_email: null,
  });
  const [parentName, setParentName] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingContact, setSavingContact] = useState(false);
  const [error, setError] = useState("");
  const [contactMessage, setContactMessage] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.attendanceSummary(),
      api.parentContact(),
      api.attendanceAlerts(),
      api.studentAttendanceHistory(),
      api.studentAttendanceEmails(),
    ])
      .then(([attendance, contact, notificationHistory, attendanceHistory, emailHistory]) => {
        if (!active) return;
        setSummary(attendance);
        setParentContact(contact);
        setParentName(contact.parent_name ?? "");
        setParentEmail(contact.parent_email ?? "");
        setAlerts(notificationHistory);
        setHistory(attendanceHistory);
        setFacultyEmails(emailHistory);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load attendance information.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api]);

  async function saveParentContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingContact(true);
    setContactMessage("");
    setError("");
    try {
      const saved = await api.updateParentContact({
        parent_name: parentName.trim() || null,
        parent_email: parentEmail.trim() || null,
      });
      setParentContact(saved);
      setParentName(saved.parent_name ?? "");
      setParentEmail(saved.parent_email ?? "");
      setContactMessage("Parent/guardian contact saved.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save parent contact information.",
      );
    } finally {
      setSavingContact(false);
    }
  }

  const presentClasses = summary?.attended_count ?? 0;
  const missedClasses = summary
    ? summary.total_count - summary.attended_count
    : 0;
  const attendanceDistribution = [
    { name: "Present", value: presentClasses, fill: "#62d6a8" },
    { name: "Absent", value: missedClasses, fill: "#f47fa5" },
  ];
  const subjectChartData = (summary?.subjects ?? []).map((subject) => ({
    subject: subject.subject_code,
    attendance: subject.attendance_percentage,
    required: subject.required_percentage,
  }));
  const monthlyAttendance = Array.from(
    history.reduce((months, record) => {
      const month = record.session_date.slice(0, 7);
      const item = months.get(month) ?? { month, present: 0, total: 0 };
      item.total += 1;
      item.present += Number(record.present);
      months.set(month, item);
      return months;
    }, new Map<string, { month: string; present: number; total: number }>()),
  )
    .map(([, item]) => ({
      month: new Date(`${item.month}-01T00:00:00`).toLocaleDateString(undefined, {
        month: "short",
        year: "2-digit",
      }),
      attendance: Math.round((item.present / item.total) * 1000) / 10,
    }));

  return (
    <motion.div
      className="attendance-page"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <header className="attendance-page-header">
        <div>
          <span className="section-eyebrow">CAMPUS LIFE</span>
          <h1>Attendance Management</h1>
          <p>Official attendance and parent notification status.</p>
        </div>
        <div className="attendance-header-icon" aria-hidden="true">
          <CalendarDays size={23} />
        </div>
      </header>

      <div className="attendance-sample-note" role="note">
        <ClipboardCheck size={17} />
        <span>
          Attendance percentages and shortage checks are calculated by CampusIQ
          from recorded attendance sessions.
        </span>
      </div>

      {error && (
        <p className="attendance-storage-warning" role="alert">
          {error}
        </p>
      )}
      {contactMessage && (
        <p className="attendance-contact-success" role="status">
          {contactMessage}
        </p>
      )}

      <section className="attendance-summary-grid" aria-label="Attendance summary">
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon purple">
            <ClipboardCheck size={18} />
          </span>
          <div>
            <p>Overall attendance</p>
            <strong>
              {loading || !summary
                ? "—"
                : `${summary.attendance_percentage.toFixed(1)}%`}
            </strong>
          </div>
        </article>
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon green">
            <CircleCheck size={18} />
          </span>
          <div>
            <p>Classes attended</p>
            <strong>{loading ? "—" : presentClasses}</strong>
          </div>
        </article>
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon pink">
            <CircleAlert size={18} />
          </span>
          <div>
            <p>Classes missed</p>
            <strong>{loading ? "—" : missedClasses}</strong>
          </div>
        </article>
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon blue">
            <BellRing size={18} />
          </span>
          <div>
            <p>Required attendance</p>
            <strong>
              {loading || !summary
                ? "—"
                : `${summary.required_percentage.toFixed(1)}%`}
            </strong>
          </div>
        </article>
      </section>

      <section className="attendance-chart-grid" aria-label="Attendance visualizations">
        <article className="attendance-panel attendance-chart-panel">
          <div className="section-heading">
            <div>
              <span className="section-eyebrow">ATTENDANCE MIX</span>
              <h3>Present and missed classes</h3>
            </div>
          </div>
          {summary?.total_count ? (
            <div className="attendance-chart">
              <ResponsiveContainer width="100%" height={230}>
                <PieChart>
                  <Pie
                    data={attendanceDistribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={4}
                  >
                    {attendanceDistribution.map((item) => (
                      <Cell key={item.name} fill={item.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="attendance-empty-copy">Charts will appear after attendance is recorded.</p>
          )}
        </article>
        <article className="attendance-panel attendance-chart-panel">
          <div className="section-heading">
            <div>
              <span className="section-eyebrow">SUBJECT PERFORMANCE</span>
              <h3>Attendance by subject</h3>
            </div>
          </div>
          {subjectChartData.length ? (
            <div className="attendance-chart">
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={subjectChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid stroke="rgba(190,143,255,.12)" vertical={false} />
                  <XAxis dataKey="subject" tick={{ fill: "#aa9fbc", fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#aa9fbc", fontSize: 10 }} />
                  <Tooltip formatter={(value) => [`${value}%`, "Attendance"]} />
                  <Bar dataKey="attendance" fill="#ad82f6" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="attendance-empty-copy">No subject attendance to chart.</p>
          )}
        </article>
        <article className="attendance-panel attendance-chart-panel attendance-trend-panel">
          <div className="section-heading">
            <div>
              <span className="section-eyebrow">MONTHLY TREND</span>
              <h3>Attendance over time</h3>
            </div>
          </div>
          {monthlyAttendance.length ? (
            <div className="attendance-chart">
              <ResponsiveContainer width="100%" height={210}>
                <BarChart data={monthlyAttendance} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid stroke="rgba(190,143,255,.12)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: "#aa9fbc", fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#aa9fbc", fontSize: 10 }} />
                  <Tooltip formatter={(value) => [`${value}%`, "Attendance"]} />
                  <Bar dataKey="attendance" fill="#61c9f0" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="attendance-empty-copy">Monthly trend appears when dated attendance records are available.</p>
          )}
        </article>
      </section>

      <section className="attendance-panel attendance-data-panel">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">SUBJECTS</span>
            <h3>Attendance by subject</h3>
            <p>Subject thresholds can differ from the institution-wide threshold.</p>
          </div>
          {summary && (
            <span className="attendance-threshold">
              {summary.below_threshold ? (
                <CircleAlert size={14} />
              ) : (
                <CircleCheck size={14} />
              )}
              {summary.below_threshold ? "Overall shortage" : "Overall on track"}
            </span>
          )}
        </div>

        {loading ? (
          <p className="attendance-empty-copy">Loading recorded attendance…</p>
        ) : summary?.subjects.length ? (
          <div className="attendance-record-list">
            {summary.subjects.map((subject) => (
              <article className="attendance-record-row" key={subject.subject_id}>
                <div>
                  <strong>{subject.subject_name}</strong>
                  <span>{subject.subject_code}</span>
                </div>
                <div className="attendance-record-count">
                  {subject.attended_count} / {subject.total_count} classes
                </div>
                <div
                  className={`attendance-record-percent ${
                    subject.below_threshold ? "at-risk" : "safe"
                  }`}
                >
                  {subject.attendance_percentage.toFixed(1)}%
                </div>
                <div className="attendance-record-threshold">
                  Required {subject.required_percentage.toFixed(1)}%
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="attendance-empty-copy">
            No attendance records have been recorded for your profile yet.
          </p>
        )}
      </section>

      <section className="attendance-panel attendance-contact-panel">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">PARENT / GUARDIAN</span>
            <h3>Notification contact</h3>
            <p>Only you and authorized administrators can view this information.</p>
          </div>
          <Mail size={19} aria-hidden="true" />
        </div>
        <form className="attendance-contact-form" onSubmit={saveParentContact}>
          <label>
            Parent/guardian name
            <input
              autoComplete="name"
              maxLength={255}
              value={parentName}
              onChange={(event) => setParentName(event.target.value)}
              placeholder="Name"
            />
          </label>
          <label>
            Email address
            <input
              autoComplete="email"
              type="email"
              maxLength={255}
              value={parentEmail}
              onChange={(event) => setParentEmail(event.target.value)}
              placeholder="guardian@example.com"
            />
          </label>
          <button type="submit" disabled={savingContact}>
            {savingContact ? "Saving…" : "Save contact"}
          </button>
        </form>
        {parentContact.parent_email && (
          <p className="attendance-contact-note">
            Shortage alerts are delivered automatically when enabled by the
            institution.
          </p>
        )}
      </section>

      <section className="attendance-panel attendance-alert-panel">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">NOTIFICATION HISTORY</span>
            <h3>Attendance alerts</h3>
            <p>Delivery status for your attendance shortage notifications.</p>
          </div>
        </div>
        {loading ? (
          <p className="attendance-empty-copy">Loading notification history…</p>
        ) : alerts.length ? (
          <div className="attendance-record-list">
            {alerts.map((alert) => (
              <article className="attendance-alert-row" key={alert.id}>
                <div>
                  <strong>
                    {alert.scope === "overall"
                      ? "Overall attendance"
                      : alert.subject_name ?? "Subject attendance"}
                  </strong>
                  <span>
                    {new Date(alert.created_at).toLocaleDateString()} ·{" "}
                    {alert.attendance_percentage.toFixed(1)}% (required{" "}
                    {alert.required_percentage.toFixed(1)}%)
                  </span>
                </div>
                <span className={`attendance-alert-status ${alert.status.toLowerCase()}`}>
                  {alert.cleared_at ? "Resolved" : alert.status}
                </span>
              </article>
            ))}
          </div>
        ) : (
          <p className="attendance-empty-copy">
            No attendance alerts have been generated.
          </p>
        )}
        <div className="attendance-email-history">
          <h4>Faculty email delivery history</h4>
          {facultyEmails.length ? facultyEmails.map((email) => (
            <article className="attendance-alert-row" key={email.id}>
              <div>
                <strong>{email.subject_line}</strong>
                <span>
                  {new Date(email.created_at).toLocaleString()} · To{" "}
                  {email.delivery_recipient ?? email.recipient_email}
                </span>
              </div>
              <span className={`attendance-alert-status ${email.status.toLowerCase()}`}>
                {email.status}
              </span>
            </article>
          )) : (
            <p className="attendance-empty-copy">No faculty attendance emails recorded.</p>
          )}
        </div>
      </section>
    </motion.div>
  );
}
