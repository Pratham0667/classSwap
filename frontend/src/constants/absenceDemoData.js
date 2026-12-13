import { DEMO_FACULTY, TIMETABLE_DEMO_CLASSES } from "./timetableDemoData.js";

export const ABSENCE_DURATIONS = ["Forenoon", "Afternoon", "Entire Day"];

function weekdayForDate(date) {
  const day = new Date(`${date}T12:00:00`).getDay();
  return day === 0 ? 7 : day;
}

export function getDemoFacultyForDepartment(departmentId) {
  return DEMO_FACULTY.filter(
    (faculty) =>
      faculty.role.toLowerCase() === "faculty"
      && (!departmentId || faculty.departmentId === departmentId),
  );
}

export function getInitialFacultyId(facultyOptions, user) {
  const identity = user?.id ?? user?.user_id;
  return facultyOptions.find(
    (faculty) => faculty.id === identity || faculty.email.toLowerCase() === user?.email?.toLowerCase(),
  )?.id ?? facultyOptions[0]?.id ?? "";
}

export function getFacultyClassesForDate(facultyId, date) {
  if (!facultyId || !date) return [];

  const weekday = weekdayForDate(date);
  return TIMETABLE_DEMO_CLASSES
    .filter((entry) => entry.facultyId === facultyId && entry.weekday === weekday)
    .sort((left, right) => left.period - right.period);
}

export function getRegularAbsenceClasses(facultyId, date, duration) {
  const classes = getFacultyClassesForDate(facultyId, date);
  if (duration === "Forenoon") return classes.filter((entry) => entry.period <= 3);
  if (duration === "Afternoon") return classes.filter((entry) => entry.period >= 4);
  if (duration === "Entire Day") return classes;
  return [];
}

function getClassesForSampleRequest(facultyId, date, duration) {
  return getRegularAbsenceClasses(facultyId, date, duration);
}

export const HOD_ABSENCE_DEMO_REQUESTS = [
  {
    id: "ABS-D01-001",
    departmentId: "D01",
    facultyId: "U004",
    date: "2026-12-14",
    type: "regular",
    duration: "Forenoon",
    reason: "Medical appointment",
    category: "",
    startTime: "",
    endTime: "",
    submissionTimestamp: "2026-12-12 09:15",
    status: "Pending",
    remarks: "",
    recommendationPreview: "No substitute has been assigned in this preview.",
    affectedClasses: getClassesForSampleRequest("U004", "2026-12-14", "Forenoon"),
  },
  {
    id: "ABS-D02-001",
    departmentId: "D02",
    facultyId: "U009",
    date: "2026-12-14",
    type: "emergency",
    duration: "",
    reason: "Unexpected medical emergency",
    category: "Medical Emergency",
    startTime: "09:30",
    endTime: "11:00",
    submissionTimestamp: "2026-12-12 10:40",
    status: "Under Review",
    remarks: "",
    recommendationPreview: "Review available faculty coverage before confirming an adjustment.",
    affectedClasses: getFacultyClassesForDate("U009", "2026-12-14"),
  },
];
