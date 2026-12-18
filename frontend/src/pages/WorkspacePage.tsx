import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Archive,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Download,
  FileText,
  Search,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { DemoDataBanner, EmptyPanel, ErrorPanel } from "../components/common/StatePanels";
import { CampusApiService } from "../services/campusApi";
import type { AIConversation } from "../services/campusApi";

export type WorkspaceVariant =
  | "academics"
  | "faculty-directory"
  | "documents"
  | "sheru"
  | "faculty-classes"
  | "faculty-students"
  | "faculty-records"
  | "faculty-profile"
  | "admin-users"
  | "admin-students"
  | "admin-faculty"
  | "admin-attendance"
  | "admin-academics"
  | "admin-documents"
  | "admin-reports"
  | "admin-settings";

interface WorkspaceConfig {
  eyebrow: string;
  title: string;
  description: string;
  icon: typeof BookOpen;
  columns: string[];
  rows: string[][];
  actions: string[];
}

const configs: Record<WorkspaceVariant, WorkspaceConfig> = {
  academics: { eyebrow: "STUDENT ACADEMICS", title: "Academic Center", description: "Your semester subjects, performance and learning plan.", icon: BookOpen, columns: ["Subject", "Code", "Credits", "Status"], rows: [["Database Management", "CSE305", "3", "In progress"], ["Artificial Intelligence", "CSE501", "3", "In progress"], ["Mini Project", "CSE510P", "2", "Registered"]], actions: ["View timetable", "View syllabus", "View results"] },
  "faculty-directory": { eyebrow: "CAMPUS DIRECTORY", title: "Faculty Directory", description: "Find faculty profiles and department contacts.", icon: Users, columns: ["Faculty", "Department", "Subjects", "Availability"], rows: [["Dr. Asha Rao", "Computer Science", "DBMS, AI", "Available"], ["Prof. Naveen Kumar", "Computer Science", "Networks, OS", "On leave"], ["Dr. Meera Shah", "Computer Science", "ML, Data Science", "Available"]], actions: ["Search faculty", "Filter department"] },
  documents: { eyebrow: "LEARNING RESOURCES", title: "Documents", description: "Browse, organize and download study resources.", icon: Archive, columns: ["Document", "Subject", "Type", "Updated"], rows: [["DBMS Unit 1 Notes", "Database Management", "PDF", "Demo"], ["AI Lab Manual", "Artificial Intelligence", "PDF", "Demo"], ["Project Report Template", "Mini Project", "DOCX", "Demo"]], actions: ["Upload document", "Filter by subject"] },
  sheru: { eyebrow: "CAMPUSIQ AI", title: "Sheru Bhai AI", description: "Ask Sheru about academics, attendance, career growth and CampusIQ.", icon: ShieldCheck, columns: [], rows: [], actions: [] },
  "faculty-classes": { eyebrow: "TEACHING", title: "Assigned Classes", description: "Review scheduled classes and assigned subjects.", icon: CalendarDays, columns: ["Class", "Subject", "Room", "Students"], rows: [["CSE 3A", "Database Management", "Lab 2", "42"], ["CSE 5A", "Artificial Intelligence", "Room 304", "38"], ["CSE 7A", "Project Review", "Seminar Hall", "28"]], actions: ["Open class", "View timetable"] },
  "faculty-students": { eyebrow: "STUDENT LISTS", title: "Students", description: "Browse enrolled students for assigned classes.", icon: Users, columns: ["Student", "USN", "Section", "Status"], rows: [["Aarav Mehta", "1NH23CS001", "CSE 3A", "Active"], ["Diya Sharma", "1NH23CS014", "CSE 3A", "Active"], ["Kabir Patel", "1NH23CS027", "CSE 3A", "Active"]], actions: ["Search students", "Export list"] },
  "faculty-records": { eyebrow: "ACADEMIC RECORDS", title: "Student Records", description: "Review academic records for assigned subjects.", icon: FileText, columns: ["Student", "Subject", "Record Type", "Status"], rows: [], actions: ["Export report"] },
  "faculty-profile": { eyebrow: "FACULTY PROFILE", title: "My Profile", description: "Review the profile information used in the faculty workspace.", icon: UserCog, columns: ["Field", "Value"], rows: [["Name", "Dr. Asha Rao"], ["Department", "Computer Science"], ["Designation", "Assistant Professor"], ["Email", "asha.rao@campusiq.demo"]], actions: ["Edit profile"] },
  "admin-users": { eyebrow: "USER MANAGEMENT", title: "All Users", description: "Review accounts and demo role assignments.", icon: UserCog, columns: ["Name", "Email", "Role", "Status"], rows: [["Prajwal", "prajwal.student@campusiq.demo", "Student", "Active"], ["Dr. Asha Rao", "asha.rao@campusiq.demo", "Faculty", "Active"], ["Campus Administrator", "admin@campusiq.demo", "Admin", "Active"]], actions: ["Add user", "Export users"] },
  "admin-students": { eyebrow: "STUDENT MANAGEMENT", title: "Students", description: "Manage institution student records.", icon: Users, columns: ["Student", "USN", "Department", "Status"], rows: [["Aarav Mehta", "1NH23CS001", "CSE", "Active"], ["Diya Sharma", "1NH23CS014", "CSE", "Active"], ["Kabir Patel", "1NH23CS027", "CSE", "Active"]], actions: ["Add student", "Filter department"] },
  "admin-faculty": { eyebrow: "FACULTY MANAGEMENT", title: "Faculty", description: "Manage faculty accounts and assignments.", icon: Users, columns: ["Faculty", "Department", "Classes", "Status"], rows: [["Dr. Asha Rao", "Computer Science", "6", "Active"], ["Prof. Naveen Kumar", "Computer Science", "4", "Active"], ["Dr. Meera Shah", "Computer Science", "5", "Active"]], actions: ["Add faculty", "Manage assignments"] },
  "admin-attendance": { eyebrow: "INSTITUTION-WIDE", title: "Attendance Alerts", description: "Configure attendance thresholds and inspect guardian notification delivery history.", icon: ClipboardCheck, columns: ["Student", "USN", "Scope", "Attendance", "Required", "Status", "Date", "Recipient"], rows: [], actions: [] },
  "admin-academics": { eyebrow: "ACADEMIC MANAGEMENT", title: "Academic Operations", description: "Review semesters, subjects and academic progress.", icon: BookOpen, columns: ["Program", "Semester", "Subjects", "Status"], rows: [["B.Tech CSE", "Semester 3", "10", "Active"], ["B.Tech CSE", "Semester 5", "10", "Active"], ["B.Tech CSE", "Semester 7", "10", "Active"]], actions: ["Manage subjects", "Manage timetable"] },
  "admin-documents": { eyebrow: "DOCUMENT MANAGEMENT", title: "Institution Documents", description: "Govern study resources and institutional files.", icon: Archive, columns: ["Document", "Owner", "Visibility", "Status"], rows: [["Academic Calendar", "Administration", "Institution", "Published"], ["CSE Syllabus", "Faculty", "Students", "Published"], ["Placement Guidelines", "Placement Cell", "Students", "Draft"]], actions: ["Upload document", "Manage access"] },
  "admin-reports": { eyebrow: "REPORTS AND ANALYTICS", title: "Campus Analytics", description: "Institution-wide demo reports and trends.", icon: ShieldCheck, columns: ["Report", "Scope", "Period", "Status"], rows: [["Attendance Summary", "Institution", "Monthly", "Ready"], ["Academic Progress", "CSE", "Semester", "Ready"], ["Placement Readiness", "Final Year", "Monthly", "Demo"]], actions: ["Generate report", "Export report"] },
  "admin-settings": { eyebrow: "SYSTEM SETTINGS", title: "CampusIQ Settings", description: "Review frontend system settings before backend integration.", icon: Settings, columns: ["Setting", "Current value", "Scope"], rows: [["Theme", "Dark violet glass", "Frontend"], ["API mode", "Not connected", "Backend"], ["Data mode", "Demo data", "Frontend"]], actions: ["Edit settings"] },
};

export default function WorkspacePage({ variant }: { variant: WorkspaceVariant }) {
  const config = configs[variant];
  const [liveRows, setLiveRows] = useState<string[][] | null>(null);
  const [liveError, setLiveError] = useState("");
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState([
    { role: "sheru", text: "Hello! I’m Sheru Bhai. Ask me about attendance, academics or career planning." },
  ]);
  const [draft, setDraft] = useState("");
  const [uploading, setUploading] = useState(false);
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [retryText, setRetryText] = useState("");
  const [attendanceThreshold, setAttendanceThreshold] = useState("75");
  const [attendanceAlertsEnabled, setAttendanceAlertsEnabled] = useState(true);
  const [savingAttendanceConfig, setSavingAttendanceConfig] = useState(false);
  const [attendanceConfigMessage, setAttendanceConfigMessage] = useState("");
  const [attendanceEmailRows, setAttendanceEmailRows] = useState<string[][]>([]);

  useEffect(() => {
    const api = new CampusApiService();
    if (variant === "sheru") {
      api.aiConversations()
        .then(async (items) => {
          setConversations(items);
          if (items.length > 0) {
            setConversationId(items[0].id);
            const detail = await api.aiConversation(items[0].id);
            setMessages(detail.messages.map((message) => ({
              role: message.role === "assistant" ? "sheru" : "student",
              text: message.content,
            })));
          }
        })
        .catch((error) => setChatError(error instanceof Error ? error.message : "Unable to load conversations."));
    } else if (variant === "faculty-directory") {
      api.facultyDirectory().then((faculty) => {
        setLiveRows(faculty.map((item) => [
          item.name,
          "Campus faculty",
          "Backend directory",
          "Available",
        ]));
      }).catch((error) => setLiveError(error instanceof Error ? error.message : "Unable to load faculty."));
    } else if (variant === "admin-users") {
      api.adminUsers().then((users) => {
        setLiveRows(users.map((user) => [
          user.name,
          user.email,
          user.roles.join(", "),
          user.is_active ? "Active" : "Inactive",
        ]));
      }).catch((error) => setLiveError(error instanceof Error ? error.message : "Unable to load users."));
    } else if (variant === "admin-attendance") {
      Promise.all([
        api.attendanceAlertConfigs(),
        api.adminAttendanceAlerts(),
        api.adminAttendanceEmails(),
      ])
        .then(([configs, alerts, emailHistory]) => {
          const globalConfig = configs.find((item) => item.scope_key === "GLOBAL");
          if (globalConfig) {
            setAttendanceThreshold(String(globalConfig.required_percentage));
            setAttendanceAlertsEnabled(globalConfig.enabled);
          }
          setLiveRows(alerts.map((alert) => [
            alert.student_name,
            alert.usn,
            alert.scope === "overall" ? "Overall" : alert.subject_name ?? "Subject",
            `${alert.attendance_percentage.toFixed(2)}%`,
            `${alert.required_percentage.toFixed(2)}%`,
            alert.cleared_at ? "Resolved" : alert.status,
            new Date(alert.created_at).toLocaleDateString(),
            alert.delivery_recipient ?? alert.recipient_email ?? "—",
          ]));
          setAttendanceEmailRows(emailHistory.map((email) => [
            email.student_name ?? email.student_id,
            email.usn ?? "—",
            email.class_id,
            email.subject_name ?? "—",
            new Date(email.created_at).toLocaleString(),
            email.recipient_email,
            email.delivery_recipient ?? "—",
            email.status,
          ]));
        })
        .catch((error) => setLiveError(error instanceof Error ? error.message : "Unable to load attendance alerts."));
    } else if (variant === "documents") {
      api.documents().then((documents) => {
        setLiveRows(documents.map((document) => [
          document.title,
          document.file_name,
          document.content_type,
          `${document.file_size} bytes`,
        ]));
      }).catch((error) => setLiveError(error instanceof Error ? error.message : "Unable to load documents."));
    } else if (variant === "academics") {
      Promise.all([api.semesters(), api.subjects(), api.academicRecords()])
        .then(([semesters, subjects, records]) => {
          setLiveRows(subjects.map((subject) => [
            subject.name,
            subject.code,
            String(subject.credits),
            `${records.filter((record) => record.subject_id === subject.id).length} live record(s)`,
          ]));
          setLiveError(semesters.length === 0 ? "No semesters have been seeded yet." : "");
        })
        .catch((error) => setLiveError(error instanceof Error ? error.message : "Unable to load academics."));
    } else if (
      variant === "faculty-classes"
      || variant === "faculty-students"
      || variant === "faculty-records"
      || variant === "faculty-profile"
    ) {
      Promise.all([
        api.facultyAssignedClasses(),
        api.facultyAssignedSubjects(),
      ])
        .then(async ([assignments, subjects]) => {
          const validAssignments = assignments.filter(
            (item): item is { subject_id: string; class_id: string } => Boolean(item.class_id),
          );
          const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
          const rosters = await Promise.all(validAssignments.map(async (assignment) => ({
            assignment,
            students: await api.facultyClassStudents(assignment.class_id, assignment.subject_id),
          })));
          if (variant === "faculty-classes") {
            setLiveRows(rosters.map(({ assignment, students }) => {
              const subject = subjectById.get(assignment.subject_id);
              return [
                assignment.class_id ?? "—",
                subject ? `${subject.code} · ${subject.name}` : "Assigned subject",
                "Not specified",
                String(students.length),
              ];
            }));
          } else if (variant === "faculty-students") {
            setLiveRows(rosters.flatMap(({ assignment, students }) => students.map((student) => [
              student.name,
              student.usn,
              assignment.class_id ?? "—",
              "Enrolled",
            ])));
          } else if (variant === "faculty-records") {
            const records = await api.academicRecords();
            const studentNames = new Map(
              rosters.flatMap(({ students }) => students.map((student) => [student.id, student.name] as const)),
            );
            setLiveRows(records.map((record) => [
              studentNames.get(record.student_id) ?? record.student_id,
              subjectById.get(record.subject_id)?.name ?? record.subject_id,
              record.record_type,
              record.status,
            ]));
          } else {
            const profile = await api.facultyProfile();
            setLiveRows([
              ["Name", profile.name],
              ["Email", profile.email],
              ["Role", profile.roles.join(", ")],
              ["Assigned class/subjects", String(validAssignments.length)],
            ]);
          }
        })
        .catch((error) => {
          setLiveRows([]);
          setLiveError(error instanceof Error ? error.message : "Unable to load faculty workspace data.");
        });
    }
  }, [variant]);

  const rows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const usesLiveFacultyData = [
      "faculty-classes",
      "faculty-students",
      "faculty-records",
      "faculty-profile",
    ].includes(variant);
    const source = liveRows ?? (usesLiveFacultyData ? [] : config.rows);
    if (!normalized) return source;
    return source.filter((row) => row.join(" ").toLowerCase().includes(normalized));
  }, [config.rows, liveRows, query, variant]);

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setChatLoading(true);
    setChatError("");
    setRetryText("");
    setMessages((current) => [...current, { role: "student", text }]);
    setDraft("");
    try {
      const response = await new CampusApiService().aiChat(text, conversationId);
      setConversationId(response.conversation_id);
      setMessages((current) => [
        ...current,
        { role: "sheru", text: response.message.content },
      ]);
      if (response.fallback) setChatError("Sheru used a fallback response because Gemini was unavailable.");
      const refreshed = await new CampusApiService().aiConversations();
      setConversations(refreshed);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send your message.";
      setChatError(message);
      setRetryText(text);
    } finally {
      setChatLoading(false);
    }
  };

  const clearConversation = async () => {
    if (!conversationId) {
      setMessages([{ role: "sheru", text: "Hello! I’m Sheru Bhai. Ask me about attendance, academics or career planning." }]);
      return;
    }
    try {
      await new CampusApiService().deleteAIConversation(conversationId);
      setConversationId(undefined);
      setConversations((current) => current.filter((item) => item.id !== conversationId));
      setMessages([{ role: "sheru", text: "Conversation cleared. How can I help you next?" }]);
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "Unable to clear conversation.");
    }
  };

  const uploadDocument = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await new CampusApiService().uploadDocument(file.name, file);
      setLiveRows((current) => [
        [uploaded.title, uploaded.file_name, uploaded.content_type, `${uploaded.file_size} bytes`],
        ...(current ?? []),
      ]);
    } catch (error) {
      setLiveError(error instanceof Error ? error.message : "Document upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const saveAttendanceConfig = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingAttendanceConfig(true);
    setAttendanceConfigMessage("");
    setLiveError("");
    try {
      await new CampusApiService().updateAttendanceAlertConfig({
        required_percentage: Number(attendanceThreshold),
        enabled: attendanceAlertsEnabled,
      });
      setAttendanceConfigMessage("Attendance alert settings saved.");
    } catch (error) {
      setLiveError(error instanceof Error ? error.message : "Unable to save attendance settings.");
    } finally {
      setSavingAttendanceConfig(false);
    }
  };

  const Icon = config.icon;

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <div>
          <span>{config.eyebrow}</span>
          <h1>{config.title}</h1>
          <p>{config.description}</p>
        </div>
        <div className="workspace-header-icon"><Icon size={24} /></div>
      </header>

      <DemoDataBanner text={variant === "sheru"
        ? "Sheru is powered by the configured Gemini backend. Personal answers use only authenticated user data."
        : variant === "admin-attendance"
          ? "Alert history is live backend data. Email delivery remains subject to institution policy and backend delivery configuration."
          : "Demo data — no live backend records are connected."} />
      {liveError && <ErrorPanel title="Backend data unavailable" text={liveError} />}
      {attendanceConfigMessage && <p className="workspace-success-message" role="status">{attendanceConfigMessage}</p>}

      {variant === "sheru" ? (
        <section className="ai-chat-shell" aria-label="Sheru Bhai demo chat">
          <div className="ai-chat-toolbar">
            <select
              aria-label="Conversation history"
              value={conversationId ?? ""}
              onChange={async (event) => {
                const id = event.target.value;
                if (!id) return;
                setConversationId(id);
                try {
                  const detail = await new CampusApiService().aiConversation(id);
                  setMessages(detail.messages.map((message) => ({
                    role: message.role === "assistant" ? "sheru" : "student",
                    text: message.content,
                  })));
                } catch (error) {
                  setChatError(error instanceof Error ? error.message : "Unable to load conversation.");
                }
              }}
            >
              <option value="">New conversation</option>
              {conversations.map((conversation) => (
                <option key={conversation.id} value={conversation.id}>{conversation.title}</option>
              ))}
            </select>
            <button type="button" onClick={() => void clearConversation()} disabled={!conversationId}>Clear conversation</button>
          </div>
          <div className="ai-chat-message-list" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`ai-chat-message ${message.role}`} key={`${message.role}-${index}`}>
                <strong>{message.role === "sheru" ? "Sheru Bhai" : "You"}</strong>
                <p>{message.text}</p>
              </div>
            ))}
            {chatLoading && (
              <div className="ai-chat-message sheru ai-chat-loading" role="status">
                <strong>Sheru Bhai</strong>
                <p>Thinking...</p>
              </div>
            )}
          </div>
          {chatError && (
            <div className="ai-chat-error" role="alert">
              <span>{chatError}</span>
              {retryText && (
                <button type="button" onClick={() => {
                  setDraft(retryText);
                }}>Retry</button>
              )}
            </div>
          )}
          <form className="ai-chat-form" onSubmit={sendMessage}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about campus life, attendance or careers..." disabled={chatLoading} />
            <button type="submit" disabled={chatLoading || !draft.trim()}>Send</button>
          </form>
        </section>
      ) : (
        <>
          {variant === "admin-attendance" && (
            <section className="workspace-table-panel attendance-admin-config">
              <div>
                <span>ALERT CONFIGURATION</span>
                <h2>Institution-wide minimum attendance</h2>
                <p>Per-subject overrides are available through the admin API.</p>
              </div>
              <form onSubmit={(event) => void saveAttendanceConfig(event)}>
                <label>
                  Required percentage
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    required
                    value={attendanceThreshold}
                    onChange={(event) => setAttendanceThreshold(event.target.value)}
                  />
                </label>
                <label className="attendance-alert-toggle">
                  <input
                    type="checkbox"
                    checked={attendanceAlertsEnabled}
                    onChange={(event) => setAttendanceAlertsEnabled(event.target.checked)}
                  />
                  Enable alerts
                </label>
                <button type="submit" disabled={savingAttendanceConfig}>
                  {savingAttendanceConfig ? "Saving…" : "Save settings"}
                </button>
              </form>
            </section>
          )}
          <section className="workspace-toolbar" aria-label="Workspace tools">
            <label>
              <Search size={16} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${config.title.toLowerCase()}...`} />
            </label>
            <div className="workspace-actions">
              {variant === "documents" && (
                <label className="workspace-upload">
                  <input
                    type="file"
                    disabled={uploading}
                    onChange={(event) => void uploadDocument(event.target.files?.[0])}
                  />
                  {uploading ? "Uploading..." : "Upload document"}
                </label>
              )}
              {config.actions.slice(0, 2).map((action) => (
                <button type="button" key={action}><Download size={14} />{action}</button>
              ))}
            </div>
          </section>

          {rows.length === 0 ? (
            <EmptyPanel title="No matching records" text="Try a different search term or clear the current filter." />
          ) : (
            <section className="workspace-table-panel">
              <div className="workspace-table-scroll">
                <table>
                  <thead><tr>{config.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={`${row.join("-")}-${index}`}>{row.map((cell, cellIndex) => <td key={`${cell}-${cellIndex}`}>{cell}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {variant === "admin-attendance" && (
            <section className="workspace-table-panel admin-email-history-panel">
              <div className="admin-email-history-heading">
                <div><span>FACULTY EMAILS</span><h2>Attendance email delivery history</h2></div>
              </div>
              {attendanceEmailRows.length ? (
                <div className="workspace-table-scroll">
                  <table>
                    <thead><tr>{["Student", "USN", "Class", "Subject", "Date", "Intended recipient", "Delivered to", "Status"].map((column) => <th key={column}>{column}</th>)}</tr></thead>
                    <tbody>{attendanceEmailRows.map((row, index) => <tr key={`${row[0]}-${index}`}>{row.map((cell, cellIndex) => <td key={`${cell}-${cellIndex}`}>{cell}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="attendance-empty-copy">No faculty attendance emails have been recorded.</p>}
            </section>
          )}
        </>
      )}
    </main>
  );
}

function ruleBasedSheruResponse(message: string) {
  const text = message.toLowerCase();
  if (text.includes("attendance")) {
    return "For attendance, open the Attendance module. I recommend staying above 75%, checking missed classes and attending the next consecutive sessions needed to reach the threshold.";
  }
  if (text.includes("academic") || text.includes("subject") || text.includes("study")) {
    return "Open Academics to review subjects and records. For study planning, break one subject into weekly topics, practise problems, revise your mistakes and track progress consistently.";
  }
  if (text.includes("career") || text.includes("job") || text.includes("placement")) {
    return "Use Career Hub to explore the Zero-to-Hero roadmap, then complete Career Assessment. Focus on one strong career direction, build two portfolio projects and practise interviews.";
  }
  if (text.includes("document") || text.includes("resource")) {
    return "Open Documents to find permitted study resources. Faculty and Admin users can upload documents; access depends on backend role permissions.";
  }
  if (text.includes("engineer") || text.includes("evolution")) {
    return "Engineer Evolution is available from Career Hub or the sidebar. It presents six chapters from your first year through professional growth.";
  }
  if (text.includes("dashboard") || text.includes("navigate") || text.includes("where")) {
    return "Use the sidebar: Dashboard for overview, Attendance for attendance, Academics for records, Faculty for directory, Documents for resources and Career Hub for growth.";
  }
  return "I can help with attendance, study planning, academics, career preparation, documents and CampusIQ navigation. Please ask a more specific campus question.";
}
