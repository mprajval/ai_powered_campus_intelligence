import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileText,
  ListTodo,
  MessageCircle,
  Target,
  TrendingUp,
} from "lucide-react";
import "./DashboardPage.css";
import { CampusApiService } from "../services/campusApi";
import { DemoDataBanner, ErrorPanel } from "../components/common/StatePanels";

const quickLinks = [
  {
    title: "Attendance",
    description: "Keep track of classes and attendance.",
    path: "/attendance",
    icon: ClipboardCheck,
    tone: "violet",
  },
  {
    title: "Academics",
    description: "Explore your courses and learning.",
    path: "/academics",
    icon: BookOpen,
    tone: "blue",
  },
  {
    title: "Career Hub",
    description: "Discover skills and career paths.",
    path: "/career",
    icon: Target,
    tone: "pink",
  },
  {
    title: "Documents",
    description: "Find your study resources.",
    path: "/documents",
    icon: FileText,
    tone: "cyan",
  },
];

const todaySchedule = [
  {
    time: "10:00 AM",
    title: "Database Internal",
    location: "Lab 2",
    kind: "Class",
  },
  {
    time: "11:00 AM",
    title: "Skill Workshop (AI/ML)",
    location: "Auditorium",
    kind: "Upcoming event",
  },
  {
    time: "02:00 PM",
    title: "Project Review",
    location: "Seminar Hall",
    kind: "Upcoming task",
  },
];

const videoPath = "/videos/Create_simple_animation_0f40af61.mp4";

export default function DashboardPage() {
  const [videoFailed, setVideoFailed] = useState(false);
  const [attendanceCount, setAttendanceCount] = useState<number | null>(null);
  const [subjectCount, setSubjectCount] = useState<number | null>(null);
  const [academicCount, setAcademicCount] = useState<number | null>(null);
  const [announcementCount, setAnnouncementCount] = useState<number | null>(null);
  const [careerCount, setCareerCount] = useState<number | null>(null);
  const [dataError, setDataError] = useState("");

  useEffect(() => {
    const api = new CampusApiService();
    let active = true;
    Promise.allSettled([
      api.attendanceMe(),
      api.subjects(),
      api.academicRecords(),
      api.announcements(),
      api.careerResults(),
    ]).then((results) => {
      if (!active) return;
      if (results[0].status === "fulfilled") {
        setAttendanceCount(results[0].value.length);
      }
      if (results[1].status === "fulfilled") setSubjectCount(results[1].value.length);
      if (results[2].status === "fulfilled") setAcademicCount(results[2].value.length);
      if (results[3].status === "fulfilled") setAnnouncementCount(results[3].value.length);
      if (results[4].status === "fulfilled") setCareerCount(results[4].value.length);
      if (results.some((result) => result.status === "rejected")) {
        setDataError("Some dashboard data could not be loaded. Demo values remain where no live record exists.");
      }
    });
    return () => { active = false; };
  }, []);

  const liveStats = useMemo(() => [
    { title: "Attendance Records", value: attendanceCount === null ? "—" : String(attendanceCount), icon: ClipboardCheck, tone: "violet" },
    { title: "Subjects", value: subjectCount === null ? "—" : String(subjectCount), icon: BookOpen, tone: "blue" },
    { title: "Announcements", value: announcementCount === null ? "—" : String(announcementCount), icon: ListTodo, tone: "pink" },
    { title: "Career Results", value: careerCount === null ? "—" : String(careerCount), icon: TrendingUp, tone: "cyan" },
  ], [attendanceCount, subjectCount, announcementCount, careerCount]);

  return (
    <div className="home-page">
      <header className="home-welcome">
        <h1>Welcome to CampusIQ!</h1>
        <p>Your campus journey starts here.</p>
      </header>

      {dataError ? <ErrorPanel title="Some live data is unavailable" text={dataError} /> : <DemoDataBanner text="Mixed live and demo dashboard data. The available backend values are shown above." />}

      <section className="home-video-section" aria-label="Sheru Bhai on campus">
        <div className="home-video-frame">
          <video
            className="home-video"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            aria-label="Sheru Bhai walking on a university campus"
            onError={() => {
              console.error(
                `Unable to load the CampusIQ hero video: ${videoPath}`
              );
              setVideoFailed(true);
            }}
          >
            <source src={videoPath} type="video/mp4" />
          </video>
          <div className="home-video-glow" aria-hidden="true" />
          <Link className="home-sheru-cta" to="/sheru">
            <MessageCircle size={18} aria-hidden="true" />
            Talk to Sheru
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          {videoFailed && (
            <div className="home-video-error" role="alert">
              Sheru Bhai's campus video could not be loaded.
            </div>
          )}
        </div>
      </section>

      <section className="home-stats" aria-labelledby="home-stats-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-stats-title">Your campus at a glance</h2>
            <p>Live counts where available; remaining items are marked clearly as demo data.</p>
          </div>
          <span className="home-sample-badge">Sample data</span>
        </div>

        <div className="home-stat-grid">
          {liveStats.map(({ title, value, icon: Icon, tone }) => (
            <article className={`home-stat-card ${tone}`} key={title}>
              <span className="home-stat-icon" aria-hidden="true">
                <Icon size={20} />
              </span>
              <div className="home-stat-copy">
                <p>{title}</p>
                <strong>{value}</strong>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-quick-section" aria-labelledby="home-quick-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-quick-title">Quick access</h2>
            <p>Pick up where you left off.</p>
          </div>
        </div>

        <nav className="home-quick-links" aria-label="Quick access">
          {quickLinks.map(({ title, description, path, icon: Icon, tone }) => (
            <Link className={`home-quick-card ${tone}`} key={path} to={path}>
              <span className="home-quick-icon" aria-hidden="true">
                <Icon size={20} />
              </span>
              <span className="home-quick-copy">
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <ArrowUpRight
                className="home-quick-arrow"
                size={16}
                aria-hidden="true"
              />
            </Link>
          ))}
        </nav>
      </section>

      <section className="home-schedule" aria-labelledby="home-schedule-title">
        <div className="home-schedule-heading">
          <div className="home-schedule-title">
            <CalendarDays size={18} aria-hidden="true" />
            <h2 id="home-schedule-title">Today's Schedule</h2>
          </div>
          <span className="home-sample-badge">Sample schedule</span>
        </div>
        <p className="home-schedule-note">
          Demonstration timetable and upcoming items until live schedule data is
          connected.
        </p>

        <div className="home-schedule-list">
          {todaySchedule.map((item) => (
            <article className="home-schedule-item" key={item.title}>
              <time>{item.time}</time>
              <div>
                <h3>{item.title}</h3>
                <p>{item.location}</p>
              </div>
              <span className="home-schedule-kind">{item.kind}</span>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
