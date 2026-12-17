import { ApiReadyService } from "./api";

export interface AttendanceRecord {
  id: string;
  session_id: string;
  student_id: string;
  present: boolean;
  remarks: string | null;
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

  adminUsers() {
    return this.request<Array<{ id: string; name: string; email: string; is_active: boolean; roles: string[] }>>("/v1/admin/users");
  }

  facultyProfile() {
    return this.request<unknown>("/v1/faculty/me");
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
