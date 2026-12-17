import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BookOpen,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  Info,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import { semesterSubjects, type Subject } from "../data/semesterSubjects";
import {
  loadAttendancePreferences,
  saveAttendancePreferences,
  type AttendancePreferences,
} from "../services/attendancePreferences";
import { CampusApiService, type AttendanceRecord as ApiAttendanceRecord } from "../services/campusApi";

const MINIMUM_ATTENDANCE_PERCENTAGE = 75;
const semesters = Object.keys(semesterSubjects).map(Number);

interface AttendanceRecord {
  subject: Subject;
  attended: number;
  total: number;
  missed: number;
  percentage: number;
  classesToReachThreshold: number;
}

function getSampleAttendance(
  subject: Subject,
  semester: number,
): AttendanceRecord {
  const subjectNumber = Number(subject.id.slice(subject.id.lastIndexOf("-") + 1));
  const totals = [24, 28, 32, 36];
  const samplePercentages = [68, 72, 76, 82, 88, 94];
  const total = totals[(subjectNumber + semester - 2) % totals.length];
  const targetPercentage =
    samplePercentages[(subjectNumber * 3 + semester) % samplePercentages.length];
  const attended = Math.round((total * targetPercentage) / 100);
  const percentage = (attended / total) * 100;
  const threshold = MINIMUM_ATTENDANCE_PERCENTAGE / 100;
  const classesToReachThreshold =
    percentage < MINIMUM_ATTENDANCE_PERCENTAGE
      ? Math.ceil((threshold * total - attended) / (1 - threshold))
      : 0;

  return {
    subject,
    attended,
    total,
    missed: total - attended,
    percentage,
    classesToReachThreshold,
  };
}

export default function AttendancePage() {
  const [preferences, setPreferences] = useState(loadAttendancePreferences);
  const [liveAttendance, setLiveAttendance] = useState<ApiAttendanceRecord[] | null>(null);
  const [liveAttendanceError, setLiveAttendanceError] = useState("");
  useEffect(() => {
    new CampusApiService().attendanceMe()
      .then(setLiveAttendance)
      .catch((error) => setLiveAttendanceError(error instanceof Error ? error.message : "Unable to load live attendance."));
  }, []);
  const [storageError, setStorageError] = useState(false);
  const currentSubjects = semesterSubjects[preferences.semester];
  const selectedSubjectIds =
    preferences.selectedSubjectIdsBySemester[preferences.semester] ?? [];
  const selectedIdSet = useMemo(
    () => new Set(selectedSubjectIds),
    [selectedSubjectIds],
  );
  const selectedSubjects = useMemo(
    () => currentSubjects.filter((subject) => selectedIdSet.has(subject.id)),
    [currentSubjects, selectedIdSet],
  );
  const attendanceRecords = useMemo(
    () =>
      selectedSubjects.map((subject) =>
        getSampleAttendance(subject, preferences.semester),
      ),
    [preferences.semester, selectedSubjects],
  );
  const totals = useMemo(
    () =>
      attendanceRecords.reduce(
        (summary, record) => ({
          attended: summary.attended + record.attended,
          total: summary.total + record.total,
          missed: summary.missed + record.missed,
        }),
        { attended: 0, total: 0, missed: 0 },
      ),
    [attendanceRecords],
  );
  const overallAttendance =
    totals.total > 0 ? (totals.attended / totals.total) * 100 : null;

  useEffect(() => {
    try {
      saveAttendancePreferences(preferences);
      setStorageError(false);
    } catch (error) {
      console.error("Could not save attendance preferences to localStorage.", error);
      setStorageError(true);
    }
  }, [preferences]);

  function setCurrentSelection(subjectIds: string[]) {
    setPreferences((current) => ({
      ...current,
      selectedSubjectIdsBySemester: {
        ...current.selectedSubjectIdsBySemester,
        [current.semester]: subjectIds,
      },
    }));
  }

  function toggleSubject(subjectId: string) {
    const nextSelection = new Set(selectedSubjectIds);
    if (nextSelection.has(subjectId)) {
      nextSelection.delete(subjectId);
    } else {
      nextSelection.add(subjectId);
    }
    setCurrentSelection([...nextSelection]);
  }

  function selectAllSubjects() {
    setCurrentSelection(currentSubjects.map((subject) => subject.id));
  }

  function clearSelection() {
    setCurrentSelection([]);
  }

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
          <p>Choose your semester and the subjects you want to track.</p>
        </div>
        <div className="attendance-header-icon" aria-hidden="true">
          <CalendarDays size={23} />
        </div>
      </header>

      <div className="attendance-sample-note" role="note">
        <Info size={17} />
        <span>
          Subject details and attendance figures are illustrative sample data,
          not official syllabus or live attendance records.
        </span>
      </div>

      {liveAttendanceError ? (
        <p className="attendance-storage-warning" role="alert">Live attendance unavailable: {liveAttendanceError}</p>
      ) : liveAttendance ? (
        <div className="attendance-sample-note" role="status">
          <CircleCheck size={17} />
          <span>
            Live attendance: {liveAttendance.length} records, {liveAttendance.filter((record) => record.present).length} present,
            {" "}{liveAttendance.filter((record) => !record.present).length} absent.
          </span>
        </div>
      ) : null}

      {storageError && (
        <p className="attendance-storage-warning" role="status">
          Your selections are available for this session, but could not be saved
          in this browser.
        </p>
      )}

      <section className="attendance-panel semester-panel">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">ACADEMIC YEAR</span>
            <h3>Select a semester</h3>
            <p>Each semester includes ten sample subjects.</p>
          </div>
          <span className="semester-count">
            <BookOpen size={14} />
            8 semesters
          </span>
        </div>

        <div className="semester-selector" aria-label="Select semester">
          {semesters.map((semester) => (
            <button
              key={semester}
              type="button"
              className={`semester-option ${
                preferences.semester === semester ? "active" : ""
              }`}
              aria-pressed={preferences.semester === semester}
              onClick={() =>
                setPreferences((current) => ({ ...current, semester }))
              }
            >
              <span>Semester {semester}</span>
              <small>10 subjects</small>
            </button>
          ))}
        </div>
      </section>

      <section className="attendance-summary-grid" aria-label="Attendance summary">
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon purple">
            <BookOpen size={18} />
          </span>
          <div>
            <p>Selected subjects</p>
            <strong>
              {selectedSubjects.length}
              <small> / {currentSubjects.length}</small>
            </strong>
          </div>
        </article>
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon blue">
            <ClipboardCheck size={18} />
          </span>
          <div>
            <p>Overall attendance</p>
            <strong>
              {overallAttendance === null
                ? "—"
                : `${overallAttendance.toFixed(1)}%`}
            </strong>
          </div>
        </article>
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon green">
            <CircleCheck size={18} />
          </span>
          <div>
            <p>Classes attended</p>
            <strong>{overallAttendance === null ? "—" : totals.attended}</strong>
          </div>
        </article>
        <article className="attendance-summary-card">
          <span className="attendance-summary-icon pink">
            <CircleAlert size={18} />
          </span>
          <div>
            <p>Classes missed</p>
            <strong>{overallAttendance === null ? "—" : totals.missed}</strong>
          </div>
        </article>
      </section>

      <section className="attendance-panel attendance-chart-panel">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">SELECTED SUBJECTS</span>
            <h3>Attendance overview</h3>
            <p>
              Overall attendance uses attended classes divided by total classes.
            </p>
          </div>
          <span className="attendance-threshold">
            <Sparkles size={14} />
            Minimum: {MINIMUM_ATTENDANCE_PERCENTAGE}%
          </span>
        </div>

        {attendanceRecords.length > 0 ? (
          <>
            <div className="attendance-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={attendanceRecords}
                  margin={{ top: 12, right: 12, left: -12, bottom: 12 }}
                >
                  <CartesianGrid
                    stroke="#33264d"
                    strokeDasharray="4 5"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="subject.code"
                    tick={{ fill: "#A99ABF", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tick={{ fill: "#A99ABF", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#17102C",
                      border: "1px solid #7541A8",
                      borderRadius: "10px",
                      color: "#fff",
                    }}
                    formatter={(value) => [
                      `${Number(value).toFixed(1)}%`,
                      "Attendance",
                    ]}
                    labelFormatter={(label) => `Subject ${label}`}
                  />
                  <ReferenceLine
                    y={MINIMUM_ATTENDANCE_PERCENTAGE}
                    stroke="#FFB768"
                    strokeDasharray="5 5"
                  />
                  <Bar
                    dataKey="percentage"
                    name="Attendance"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                    isAnimationActive
                  >
                    {attendanceRecords.map((record) => (
                      <Cell
                        key={record.subject.id}
                        fill={
                          record.percentage < MINIMUM_ATTENDANCE_PERCENTAGE
                            ? "#F079A9"
                            : "#B86CFF"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="attendance-chart-legend">
              <span>
                <i className="attendance-legend-sample" />
                Sample attendance
              </span>
              <span>
                <i className="attendance-legend-threshold" />
                {MINIMUM_ATTENDANCE_PERCENTAGE}% minimum
              </span>
            </div>
          </>
        ) : (
          <div className="attendance-empty-state">
            <span>
              <ClipboardCheck size={22} />
            </span>
            <h4>No subjects selected</h4>
            <p>
              Select one or more subjects below to see sample attendance
              calculations and the chart.
            </p>
          </div>
        )}
      </section>

      <section className="attendance-panel subject-panel">
        <div className="section-heading subject-panel-heading">
          <div>
            <span className="section-eyebrow">SEMESTER {preferences.semester}</span>
            <h3>Subjects</h3>
            <p>
              {selectedSubjects.length} of {currentSubjects.length} selected
            </p>
          </div>
          <div className="subject-selection-actions">
            <button
              className="subject-action-button"
              type="button"
              onClick={selectAllSubjects}
              disabled={selectedSubjects.length === currentSubjects.length}
            >
              Select all
            </button>
            <button
              className="subject-action-button"
              type="button"
              onClick={clearSelection}
              disabled={selectedSubjects.length === 0}
            >
              Clear selection
            </button>
          </div>
        </div>

        <div className="attendance-subject-list">
          {currentSubjects.map((subject, index) => {
            const record = attendanceRecords.find(
              (item) => item.subject.id === subject.id,
            );
            const selected = selectedIdSet.has(subject.id);
            const safe =
              record !== undefined &&
              record.percentage >= MINIMUM_ATTENDANCE_PERCENTAGE;

            return (
              <motion.article
                layout
                key={subject.id}
                className={`attendance-subject-card ${
                  selected ? "selected" : ""
                }`}
                transition={{ duration: 0.2 }}
              >
                <div className="attendance-subject-main">
                  <label className="subject-checkbox-label">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleSubject(subject.id)}
                      aria-label={`Include ${subject.name} in attendance`}
                    />
                    <span className="subject-checkbox" aria-hidden="true" />
                  </label>
                  <div className="attendance-subject-number">
                    {String(index + 1).padStart(2, "0")}
                  </div>
                  <div className="attendance-subject-name">
                    <h4>{subject.name}</h4>
                    <p>
                      <span>{subject.code}</span>
                      <span>{subject.credits} credits</span>
                      <span>{subject.type}</span>
                    </p>
                  </div>
                  {record && (
                    <span
                      className={`attendance-status ${
                        safe ? "safe" : "at-risk"
                      }`}
                    >
                      {safe ? <CircleCheck size={14} /> : <CircleAlert size={14} />}
                      {safe ? "Safe" : "At Risk"}
                    </span>
                  )}
                </div>

                {record ? (
                  <div className="attendance-subject-details">
                    <div className="subject-attendance-percent">
                      <span>Attendance</span>
                      <strong>{record.percentage.toFixed(1)}%</strong>
                      <div
                        className="subject-attendance-progress"
                        role="progressbar"
                        aria-label={`${subject.name} attendance`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Number(record.percentage.toFixed(1))}
                      >
                        <span
                          style={{
                            width: `${Math.min(record.percentage, 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                    <div className="subject-class-stat">
                      <span>Classes attended</span>
                      <strong>{record.attended}</strong>
                    </div>
                    <div className="subject-class-stat">
                      <span>Total classes</span>
                      <strong>{record.total}</strong>
                    </div>
                    <div className="subject-class-stat">
                      <span>Classes missed</span>
                      <strong>{record.missed}</strong>
                    </div>
                    {!safe && (
                      <p className="attendance-recovery-note">
                        Attend {record.classesToReachThreshold} consecutive{" "}
                        {record.classesToReachThreshold === 1
                          ? "class"
                          : "classes"}{" "}
                        to reach {MINIMUM_ATTENDANCE_PERCENTAGE}%.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="unselected-subject-hint">
                    Select this subject to include its sample attendance.
                  </p>
                )}
              </motion.article>
            );
          })}
        </div>
      </section>
    </motion.div>
  );
}
