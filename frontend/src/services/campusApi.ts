import { ApiReadyService } from "./api";

export interface AttendanceRecord {
  id: string;
  session_id: string;
  student_id: string;
  present: boolean;
  remarks: string | null;
}

export interface StudentAttendanceHistoryItem {
  id: string;
  subject_code: string;
  subject_name: string;
  class_id: string;
  session_date: string;
  present: boolean;
}

export interface FacultyClassStudent {
  id: string;
  usn: string;
  name: string;
  email: string;
}

export interface FacultyClassAttendanceSummary extends AttendanceSummary {
  student_id: string;
  student_name: string;
  usn: string;
}

export interface FacultyAttendanceSession {
  id: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  class_id: string;
  session_date: string;
  records: Array<{
    record_id: string | null;
    student_id: string;
    student_name: string;
    usn: string;
    present: boolean | null;
    remarks: string | null;
  }>;
}

export interface FacultyAttendanceEmail {
  id: string;
  student_id: string;
  subject_id: string;
  class_id: string;
  recipient_email: string;
  delivery_recipient: string | null;
  subject_line: string;
  status: string;
  attempted_at: string | null;
  sent_at: string | null;
  last_error: string | null;
  created_at: string;
  is_demo: boolean;
  student_name?: string;
  usn?: string;
  subject_name?: string;
}

export interface AdminAttendanceSummary {
  department_count: number;
  student_count: number;
  record_count: number;
  present_count: number;
  attendance_percentage: number;
  shortage_student_count: number;
  departments: Array<{
    department_code: string;
    department_name: string;
    student_count: number;
    record_count: number;
    present_count: number;
    attendance_percentage: number;
    shortage_student_count: number;
  }>;
}

export interface AttendanceSubjectSummary {
  subject_id: string;
  subject_code: string;
  subject_name: string;
  attended_count: number;
  total_count: number;
  attendance_percentage: number;
  required_percentage: number;
  below_threshold: boolean;
}

export interface AttendanceSummary {
  attended_count: number;
  total_count: number;
  attendance_percentage: number;
  required_percentage: number;
  below_threshold: boolean;
  subjects: AttendanceSubjectSummary[];
}

export interface ParentContact {
  parent_name: string | null;
  parent_email: string | null;
}

export interface AttendanceAlert {
  id: string;
  scope: "overall" | "subject";
  subject_name: string | null;
  attendance_percentage: number;
  required_percentage: number;
  status: string;
  attempt_count: number;
  created_at: string;
  sent_at: string | null;
  cleared_at: string | null;
}

export interface AdminAttendanceAlert extends AttendanceAlert {
  student_id: string;
  student_name: string;
  usn: string;
  recipient_name: string | null;
  recipient_email: string | null;
  delivery_recipient: string | null;
  last_attempt_at: string | null;
  next_retry_at: string | null;
  last_error: string | null;
}

export interface AttendanceAlertConfig {
  id: string;
  scope_key: string;
  subject_id: string | null;
  required_percentage: number;
  enabled: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: string;
  published_at: string | null;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  read_at: string | null;
}

export interface AcademicRecord {
  id: string;
  student_id: string;
  subject_id: string;
  record_type: string;
  status: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  credits: number;
  subject_type: string;
}

export interface Semester {
  id: string;
  number: number;
  name: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  file_name: string;
  content_type: string;
  file_size: number;
  visibility: string;
}

export interface AIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface AIConversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AIConversationDetail extends AIConversation {
  messages: AIMessage[];
}

export class CampusApiService extends ApiReadyService {
  attendanceMe() {
    return this.request<AttendanceRecord[]>("/v1/attendance/me");
  }

  attendanceSummary() {
    return this.request<AttendanceSummary>("/v1/attendance/me/summary");
  }

  studentAttendanceHistory() {
    return this.request<StudentAttendanceHistoryItem[]>("/v1/attendance/me/history");
  }

  studentAttendanceEmails() {
    return this.request<FacultyAttendanceEmail[]>("/v1/attendance/emails/me");
  }

  parentContact() {
    return this.request<ParentContact>("/v1/students/me/parent-contact");
  }

  updateParentContact(contact: ParentContact) {
    return this.request<ParentContact>("/v1/students/me/parent-contact", {
      method: "PUT",
      body: JSON.stringify(contact),
    });
  }

  attendanceAlerts() {
    return this.request<AttendanceAlert[]>("/v1/attendance/alerts/me");
  }

  adminAttendanceAlerts() {
    return this.request<AdminAttendanceAlert[]>("/v1/admin/attendance-alerts");
  }

  attendanceAlertConfigs() {
    return this.request<AttendanceAlertConfig[]>("/v1/admin/attendance-alerts/config");
  }

  updateAttendanceAlertConfig(config: {
    subject_id?: string | null;
    required_percentage: number;
    enabled: boolean;
  }) {
    return this.request<AttendanceAlertConfig>("/v1/admin/attendance-alerts/config", {
      method: "PUT",
      body: JSON.stringify(config),
    });
  }

  subjects() {
    return this.request<Subject[]>("/v1/academics/subjects");
  }

  semesters() {
    return this.request<Semester[]>("/v1/academics/semesters");
  }

  academicRecords() {
    return this.request<AcademicRecord[]>("/v1/academics/records");
  }

  announcements() {
    return this.request<Announcement[]>("/v1/announcements");
  }

  notifications() {
    return this.request<Notification[]>("/v1/notifications");
  }

  careerResults() {
    return this.request<Array<{ career_name: string; match_percentage: number; assessment_id: string }>>("/v1/career/results/me");
  }

  documents() {
    return this.request<DocumentItem[]>("/v1/documents");
  }

  uploadDocument(title: string, file: File) {
    const form = new FormData();
    form.append("title", title);
    form.append("visibility", "PRIVATE");
    form.append("file", file);
    return this.requestMultipart<DocumentItem>("/v1/documents/upload", form);
  }

  deleteDocument(id: string) {
    return this.request<void>(`/v1/documents/${id}`, { method: "DELETE" });
  }

  adminDashboard() {
    return this.request<{
      user_count: number;
      student_count: number;
      faculty_count: number;
      attendance_session_count: number;
      attendance_record_count: number;
      academic_record_count: number;
    }>("/v1/admin/dashboard");
  }

  adminAttendanceSummary() {
    return this.request<AdminAttendanceSummary>("/v1/admin/attendance-summary");
  }

  adminAttendanceEmails() {
    return this.request<FacultyAttendanceEmail[]>("/v1/admin/attendance-emails");
  }

  adminUsers() {
    return this.request<Array<{ id: string; name: string; email: string; is_active: boolean; roles: string[] }>>("/v1/admin/users");
  }

  facultyProfile() {
    return this.request<{
      id: string;
      name: string;
      email: string;
      roles: string[];
      is_active: boolean;
    }>("/v1/faculty/me");
  }

  facultyDirectory() {
    return this.request<Array<{ id: string; name: string; email: string; roles: string[] }>>("/v1/faculty");
  }

  facultyAssignedClasses() {
    return this.request<Array<{ subject_id: string; class_id: string | null }>>("/v1/faculty/me/classes");
  }

  facultyAssignedSubjects() {
    return this.request<Array<{ id: string; code: string; name: string; credits: number }>>("/v1/faculty/me/subjects");
  }

  facultyClassStudents(classId: string, subjectId: string) {
    return this.request<FacultyClassStudent[]>(
      `/v1/faculty/classes/${encodeURIComponent(classId)}/students?subject_id=${encodeURIComponent(subjectId)}`,
    );
  }

  facultyClassAttendanceSummary(classId: string) {
    return this.request<FacultyClassAttendanceSummary[]>(
      `/v1/attendance/class/${encodeURIComponent(classId)}/summary`,
    );
  }

  facultyClassSessions(classId: string, subjectId: string) {
    return this.request<FacultyAttendanceSession[]>(
      `/v1/attendance/class/${encodeURIComponent(classId)}/sessions?subject_id=${encodeURIComponent(subjectId)}`,
    );
  }

  createAttendanceSession(payload: {
    subject_id: string;
    class_id: string;
    session_date: string;
  }) {
    return this.request<{ id: string }>("/v1/attendance/sessions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  saveAttendanceSession(
    sessionId: string,
    records: Array<{ student_id: string; present: boolean; remarks?: string | null }>,
  ) {
    return this.request<AttendanceRecord[]>(
      `/v1/attendance/sessions/${encodeURIComponent(sessionId)}/records`,
      {
        method: "PUT",
        body: JSON.stringify(records),
      },
    );
  }

  sendFacultyAttendanceEmail(
    classId: string,
    payload: { student_id: string; subject_id: string; recipient_email: string },
  ) {
    return this.request<FacultyAttendanceEmail>(
      `/v1/attendance/class/${encodeURIComponent(classId)}/emails`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  }

  facultyAttendanceEmails(classId: string) {
    return this.request<FacultyAttendanceEmail[]>(
      `/v1/attendance/class/${encodeURIComponent(classId)}/emails`,
    );
  }

  careerAssessment(answers: Array<{ career: string; points: string }>) {
    return this.request<{ id: string; status: string; career_result_count: number }>("/v1/career/assessments", {
      method: "POST",
      body: JSON.stringify({ answers }),
    });
  }

  createAIConversation(title = "Sheru Bhai Chat") {
    return this.request<AIConversation>("/v1/ai/conversations", {
      method: "POST",
      body: JSON.stringify({ title }),
    });
  }

  aiConversations() {
    return this.request<AIConversation[]>("/v1/ai/conversations");
  }

  aiConversation(id: string) {
    return this.request<AIConversationDetail>(`/v1/ai/conversations/${id}`);
  }

  deleteAIConversation(id: string) {
    return this.request<void>(`/v1/ai/conversations/${id}`, { method: "DELETE" });
  }

  aiChat(message: string, conversationId?: string) {
    return this.request<{
      conversation_id: string;
      message: AIMessage;
      fallback: boolean;
    }>("/v1/ai/chat", {
      method: "POST",
      body: JSON.stringify({
        message,
        conversation_id: conversationId ?? null,
      }),
    });
  }
}
