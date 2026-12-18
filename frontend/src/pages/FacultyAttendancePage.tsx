import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarDays, CheckCircle2, CircleAlert, Mail, Save } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CampusApiService, type FacultyAttendanceEmail, type FacultyAttendanceSession, type FacultyClassAttendanceSummary, type FacultyClassStudent } from "../services/campusApi";

type Assignment = { subject_id: string; class_id: string | null };

function localDateValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function FacultyAttendancePage() {
  const api = useMemo(() => new CampusApiService(), []);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [subjects, setSubjects] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [selectedAssignment, setSelectedAssignment] = useState("");
  const [students, setStudents] = useState<FacultyClassStudent[]>([]);
  const [summaries, setSummaries] = useState<FacultyClassAttendanceSummary[]>([]);
  const [sessions, setSessions] = useState<FacultyAttendanceSession[]>([]);
  const [emails, setEmails] = useState<FacultyAttendanceEmail[]>([]);
  const [attendance, setAttendance] = useState<Record<string, boolean | null>>({});
  const [sessionDate, setSessionDate] = useState(localDateValue);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingFor, setSendingFor] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([api.facultyAssignedClasses(), api.facultyAssignedSubjects()])
      .then(([assigned, subjectList]) => {
        if (!active) return;
        const validAssignments = assigned.filter((item) => item.class_id);
        setAssignments(validAssignments);
        setSubjects(subjectList);
        setSelectedAssignment(
          validAssignments[0]
            ? `${validAssignments[0].class_id}|${validAssignments[0].subject_id}`
            : "",
        );
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Unable to load assigned classes.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api]);

  const activeAssignment = assignments.find(
    (item) => `${item.class_id}|${item.subject_id}` === selectedAssignment,
  );
  const selectedSubject = subjects.find((subject) => subject.id === activeAssignment?.subject_id);

  useEffect(() => {
    if (!activeAssignment?.class_id) {
      setStudents([]);
      setSummaries([]);
      setSessions([]);
      setEmails([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      api.facultyClassStudents(activeAssignment.class_id, activeAssignment.subject_id),
      api.facultyClassAttendanceSummary(activeAssignment.class_id),
      api.facultyClassSessions(activeAssignment.class_id, activeAssignment.subject_id),
      api.facultyAttendanceEmails(activeAssignment.class_id),
    ])
      .then(([roster, classSummaries, attendanceSessions, emailHistory]) => {
        if (!active) return;
        setStudents(roster);
        setSummaries(classSummaries);
        setSessions(attendanceSessions);
        setEmails(emailHistory.filter((item) => item.subject_id === activeAssignment.subject_id));
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Unable to load class attendance.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeAssignment?.class_id, activeAssignment?.subject_id, api]);

  useEffect(() => {
    const existing = sessions.find((session) => session.session_date === sessionDate);
    if (!existing) {
      setAttendance(Object.fromEntries(students.map((student) => [student.id, null])));
      return;
    }
    setAttendance(Object.fromEntries(
      existing.records.map((record) => [record.student_id, record.present]),
    ));
  }, [sessionDate, sessions, students]);

  const selectedSubjectSummary = summaries.map((student) => {
    const subjectSummary = student.subjects.find(
      (subject) => subject.subject_id === activeAssignment?.subject_id,
    );
    return {
      name: student.student_name,
      usn: student.usn,
      studentId: student.student_id,
      attendance: subjectSummary?.attendance_percentage ?? 0,
      attended: subjectSummary?.attended_count ?? 0,
      total: subjectSummary?.total_count ?? 0,
      required: subjectSummary?.required_percentage ?? student.required_percentage,
    };
  }).filter((student) => students.some((item) => item.id === student.studentId));
  const totalAttended = selectedSubjectSummary.reduce((total, item) => total + item.attended, 0);
  const totalClasses = selectedSubjectSummary.reduce((total, item) => total + item.total, 0);
  const classPercentage = totalClasses ? Math.round((totalAttended / totalClasses) * 1000) / 10 : 0;
  const requiredPercentage = selectedSubjectSummary[0]?.required ?? 75;
  const atRiskCount = selectedSubjectSummary.filter(
    (item) => item.total > 0 && item.attendance < item.required,
  ).length;
  const chartData = selectedSubjectSummary.map((item) => ({
    student: item.usn,
    attendance: item.attendance,
  }));
  const distribution = [
    { name: "Present", value: totalAttended, fill: "#62d6a8" },
    { name: "Absent", value: Math.max(totalClasses - totalAttended, 0), fill: "#f47fa5" },
  ];

  async function saveAttendance() {
    if (!activeAssignment?.class_id) return;
    if (students.some((student) => attendance[student.id] === null || attendance[student.id] === undefined)) {
      setError("Choose Present or Absent for every enrolled student before saving.");
      return;
    }
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const currentSession = sessions.find((session) => session.session_date === sessionDate);
      const created = currentSession
        ? { id: currentSession.id }
        : await api.createAttendanceSession({
            subject_id: activeAssignment.subject_id,
            class_id: activeAssignment.class_id,
            session_date: sessionDate,
          });
      await api.saveAttendanceSession(
        created.id,
        students.map((student) => ({
          student_id: student.id,
          present: Boolean(attendance[student.id]),
        })),
      );
      const [updatedSessions, updatedSummaries, updatedEmails] = await Promise.all([
        api.facultyClassSessions(activeAssignment.class_id, activeAssignment.subject_id),
        api.facultyClassAttendanceSummary(activeAssignment.class_id),
        api.facultyAttendanceEmails(activeAssignment.class_id),
      ]);
      setSessions(updatedSessions);
      setSummaries(updatedSummaries);
      setEmails(updatedEmails.filter((item) => item.subject_id === activeAssignment.subject_id));
      setMessage("Attendance saved. The backend recalculated attendance and shortage alerts.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save attendance.");
    } finally {
      setSaving(false);
    }
  }

  async function sendEmail(event: FormEvent<HTMLFormElement>, studentId: string) {
    event.preventDefault();
    if (!activeAssignment?.class_id) return;
    const recipient = String(new FormData(event.currentTarget).get("recipient") ?? "").trim();
    setSendingFor(studentId);
    setMessage("");
    setError("");
    try {
      const email = await api.sendFacultyAttendanceEmail(activeAssignment.class_id, {
        student_id: studentId,
        subject_id: activeAssignment.subject_id,
        recipient_email: recipient,
      });
      setEmails((current) => [email, ...current.filter((item) => item.id !== email.id)]);
      setMessage(
        email.status === "SENT"
          ? `Email accepted by the configured provider for ${email.delivery_recipient}.`
          : `Email was not sent: ${email.status}${email.last_error ? ` — ${email.last_error}` : ""}`,
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to send attendance email.");
    } finally {
      setSendingFor("");
    }
  }

  return (
    <main className="faculty-attendance-page">
      <header className="attendance-page-header">
        <div>
          <span className="section-eyebrow">FACULTY WORKSPACE</span>
          <h1>Attendance Management</h1>
          <p>Record class attendance, review live analytics, and send a guardian update.</p>
        </div>
        <div className="attendance-header-icon" aria-hidden="true"><CalendarDays size={23} /></div>
      </header>

      <section className="faculty-attendance-toolbar">
        <label>
          Assigned class and subject
          <select
            value={selectedAssignment}
            onChange={(event) => {
              setSelectedAssignment(event.target.value);
              setMessage("");
            }}
            disabled={loading || assignments.length === 0}
          >
            {assignments.map((item) => {
              const subject = subjects.find((entry) => entry.id === item.subject_id);
              return (
                <option key={`${item.class_id}|${item.subject_id}`} value={`${item.class_id}|${item.subject_id}`}>
                  {item.class_id} · {subject?.code ?? "Subject"} — {subject?.name ?? ""}
                </option>
              );
            })}
          </select>
        </label>
        <label>
          Attendance date
          <input type="date" value={sessionDate} onChange={(event) => setSessionDate(event.target.value)} />
        </label>
        {activeAssignment && (
          <button type="button" className="faculty-save-attendance" onClick={() => void saveAttendance()} disabled={saving || loading || students.length === 0}>
            <Save size={15} />{saving ? "Saving…" : "Save attendance"}
          </button>
        )}
      </section>

      {error && <p className="attendance-storage-warning" role="alert">{error}</p>}
      {message && <p className="attendance-contact-success" role="status">{message}</p>}
      {!loading && assignments.length === 0 && (
        <p className="attendance-empty-copy">No class and subject assignments are available for this faculty account.</p>
      )}

      <section className="attendance-summary-grid" aria-label="Class attendance overview">
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon purple"><CheckCircle2 size={18} /></span>
          <div><p>Class attendance</p><strong>{loading ? "—" : `${classPercentage}%`}</strong></div>
        </article>
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon green"><CheckCircle2 size={18} /></span>
          <div><p>Enrolled students</p><strong>{loading ? "—" : students.length}</strong></div>
        </article>
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon pink"><CircleAlert size={18} /></span>
          <div><p>Below threshold</p><strong>{loading ? "—" : atRiskCount}</strong></div>
        </article>
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon blue"><CalendarDays size={18} /></span>
          <div><p>Required</p><strong>{loading ? "—" : `${requiredPercentage}%`}</strong></div>
        </article>
      </section>

      <section className="faculty-attendance-chart-grid">
        <article className="attendance-panel attendance-chart-panel">
          <div className="section-heading"><div><span className="section-eyebrow">CLASS PERFORMANCE</span><h3>Attendance by student</h3></div></div>
          {chartData.length ? (
            <div className="attendance-chart">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 42 }}>
                  <CartesianGrid stroke="rgba(190,143,255,.12)" vertical={false} />
                  <XAxis dataKey="student" interval={0} angle={-30} textAnchor="end" tick={{ fill: "#aa9fbc", fontSize: 9 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#aa9fbc", fontSize: 10 }} />
                  <Tooltip formatter={(value) => [`${value}%`, "Attendance"]} />
                  <ReferenceLine y={requiredPercentage} stroke="#ffb768" strokeDasharray="4 4" />
                  <Bar dataKey="attendance" fill="#ad82f6" radius={[4, 4, 0, 0]}>
                    {chartData.map((item) => (
                      <Cell key={item.student} fill={item.attendance < requiredPercentage ? "#f47fa5" : "#62d6a8"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="attendance-empty-copy">No students or attendance records to chart.</p>}
        </article>
        <article className="attendance-panel attendance-chart-panel">
          <div className="section-heading"><div><span className="section-eyebrow">ATTENDANCE MIX</span><h3>Present and absent</h3></div></div>
          {totalClasses ? (
            <div className="attendance-chart">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={distribution} dataKey="value" nameKey="name" innerRadius={62} outerRadius={92} paddingAngle={4}>
                    {distribution.map((item) => <Cell key={item.name} fill={item.fill} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="attendance-empty-copy">Recorded class data will appear here.</p>}
        </article>
      </section>

      <section className="attendance-panel faculty-roster-panel">
        <div className="section-heading">
          <div><span className="section-eyebrow">CLASS ROSTER</span><h3>{activeAssignment?.class_id} · {selectedSubject?.name ?? "Attendance"}</h3><p>Roster is limited to students enrolled in this assigned subject.</p></div>
        </div>
        {loading ? <p className="attendance-empty-copy">Loading enrolled students…</p> : students.length ? (
          <div className="faculty-roster-list">
            {students.map((student) => {
              const performance = selectedSubjectSummary.find((item) => item.studentId === student.id);
              const currentEmail = emails.find((item) => item.student_id === student.id);
              return (
                <article className="faculty-roster-row" key={student.id}>
                  <div className="faculty-roster-student"><strong>{student.name}</strong><span>{student.usn} · {performance?.attendance.toFixed(1) ?? "0.0"}% attendance</span></div>
                  <div className="faculty-mark-controls" aria-label={`Attendance for ${student.name}`}>
                    <button type="button" className={attendance[student.id] === true ? "selected present" : ""} onClick={() => setAttendance((current) => ({ ...current, [student.id]: true }))}>Present</button>
                    <button type="button" className={attendance[student.id] === false ? "selected absent" : ""} onClick={() => setAttendance((current) => ({ ...current, [student.id]: false }))}>Absent</button>
                  </div>
                  <form className="faculty-email-form" onSubmit={(event) => void sendEmail(event, student.id)}>
                    <input type="email" name="recipient" aria-label={`Guardian email for ${student.name}`} placeholder="Guardian/test inbox email" required />
                    <button type="submit" disabled={sendingFor === student.id}>
                      <Mail size={14} />{sendingFor === student.id ? "Sending…" : "Send update"}
                    </button>
                  </form>
                  {currentEmail && <span className={`attendance-alert-status ${currentEmail.status.toLowerCase()}`}>{currentEmail.status}</span>}
                </article>
              );
            })}
          </div>
        ) : <p className="attendance-empty-copy">No students are enrolled in this subject.</p>}
      </section>

      <section className="attendance-panel attendance-alert-panel">
        <div className="section-heading"><div><span className="section-eyebrow">EMAIL HISTORY</span><h3>Guardian update delivery</h3><p>Sent only when the configured provider accepts the message; test routing is shown explicitly.</p></div></div>
        {emails.length ? (
          <div className="attendance-record-list">
            {emails.map((email) => (
              <article className="attendance-alert-row" key={email.id}>
                <div><strong>{email.student_name ?? email.student_id} · {email.subject_line}</strong><span>{new Date(email.created_at).toLocaleString()} · To {email.delivery_recipient ?? email.recipient_email}</span></div>
                <span className={`attendance-alert-status ${email.status.toLowerCase()}`}>{email.status}</span>
              </article>
            ))}
          </div>
        ) : <p className="attendance-empty-copy">No guardian emails have been attempted for this class.</p>}
      </section>
    </main>
  );
}
