import { semesterSubjects } from "../data/semesterSubjects";

const PREFERENCES_STORAGE_KEY = "campusiq.attendance.preferences.v1";
const semesters = Object.keys(semesterSubjects).map(Number);

export interface AttendancePreferences {
  semester: number;
  selectedSubjectIdsBySemester: Record<number, string[]>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidSemester(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    semesterSubjects[value] !== undefined
  );
}

function createDefaultPreferences(): AttendancePreferences {
  const selectedSubjectIdsBySemester: Record<number, string[]> = {};

  for (const [semester, subjects] of Object.entries(semesterSubjects)) {
    selectedSubjectIdsBySemester[Number(semester)] = subjects.map(
      (subject) => subject.id,
    );
  }

  return { semester: 1, selectedSubjectIdsBySemester };
}

export function loadAttendancePreferences(): AttendancePreferences {
  const defaults = createDefaultPreferences();
  if (typeof window === "undefined") return defaults;

  try {
    const stored = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!stored) return defaults;

    const parsed: unknown = JSON.parse(stored);
    if (!isRecord(parsed)) {
      console.warn("Ignoring invalid attendance preferences in localStorage.");
      return defaults;
    }

    const semester = isValidSemester(parsed.semester)
      ? parsed.semester
      : defaults.semester;
    if (!isValidSemester(parsed.semester) && parsed.semester !== undefined) {
      console.warn("Ignoring invalid stored attendance semester.");
    }

    const hasStoredSelections =
      parsed.selectedSubjectIdsBySemester !== undefined;
    const storedSelections = isRecord(parsed.selectedSubjectIdsBySemester)
      ? parsed.selectedSubjectIdsBySemester
      : {};
    if (
      hasStoredSelections &&
      !isRecord(parsed.selectedSubjectIdsBySemester)
    ) {
      console.warn("Ignoring invalid stored attendance subject selections.");
    }

    const selectedSubjectIdsBySemester = {
      ...defaults.selectedSubjectIdsBySemester,
    };

    for (const currentSemester of semesters) {
      const value = storedSelections[String(currentSemester)];
      if (value === undefined) continue;

      if (!Array.isArray(value)) {
        console.warn(
          `Ignoring invalid subject selection for semester ${currentSemester}.`,
        );
        continue;
      }

      const validIds = new Set(
        semesterSubjects[currentSemester].map((subject) => subject.id),
      );
      selectedSubjectIdsBySemester[currentSemester] = [
        ...new Set(
          value.filter(
            (id): id is string => typeof id === "string" && validIds.has(id),
          ),
        ),
      ];
    }

    return {
      semester,
      selectedSubjectIdsBySemester,
    };
  } catch (error) {
    console.warn("Could not load attendance preferences from localStorage.", error);
    return defaults;
  }
}

export function saveAttendancePreferences(
  preferences: AttendancePreferences,
): void {
  window.localStorage.setItem(
    PREFERENCES_STORAGE_KEY,
    JSON.stringify(preferences),
  );
}
