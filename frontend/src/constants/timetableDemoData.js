// Source rows are kept in CSV column order and resolved below.
const SOURCE_DEPARTMENTS = [
  ["D01", "Computer Science and Design", "U002"],
  ["D02", "Artificial Intelligence", "U003"],
];
const SOURCE_FACULTY = [
  ["U002", "Kavya Shetty", "kavya.shetty@gmail.com", "HOD", "D01"],
  ["U003", "Arjun Nair", "arjun.nair@gmail.com", "HOD", "D02"],
  ["U004", "Rohan Bhat", "rohan.bhat@gmail.com", "Faculty", "D01"],
  ["U005", "Nisha Pai", "nisha.pai@gmail.com", "Faculty", "D01"],
  ["U006", "Aditya Kulkarni", "aditya.kulkarni@gmail.com", "Faculty", "D01"],
  ["U007", "Sneha Kamath", "sneha.kamath@gmail.com", "Faculty", "D01"],
  ["U008", "Varun Hegde", "varun.hegde@gmail.com", "Faculty", "D01"],
  ["U009", "Ishan Shetty", "ishan.shetty@gmail.com", "Faculty", "D02"],
  ["U010", "Priya Menon", "priya.menon@gmail.com", "Faculty", "D02"],
  ["U011", "Karthik Rao", "karthik.rao@gmail.com", "Faculty", "D02"],
  ["U012", "Ananya Pai", "ananya.pai@gmail.com", "Faculty", "D02"],
  ["U013", "Rahul Shenoy", "rahul.shenoy@gmail.com", "Faculty", "D02"],
];
const SOURCE_SUBJECTS = [
  ["D01S01", "Data Structures and Algorithms", "D01", "THEORY", "5"],
  ["D01S02", "Database Management Systems", "D01", "THEORY", "5"],
  ["D01S03", "Computer Networks", "D01", "THEORY", "5"],
  ["D01S04", "Object Oriented Design and Programming", "D01", "THEORY", "5"],
  ["D01S05", "Web Technology", "D01", "LAB", "5"],
  ["D01S06", "Design Thinking Studio", "D01", "STUDIO", "5"],
  ["D02S01", "Artificial Intelligence", "D02", "THEORY", "5"],
  ["D02S02", "Machine Learning", "D02", "THEORY", "5"],
  ["D02S03", "Probability and Statistics", "D02", "THEORY", "5"],
  ["D02S04", "Data Mining", "D02", "THEORY", "5"],
  ["D02S05", "Python Programming Lab", "D02", "LAB", "5"],
  ["D02S06", "Neural Networks", "D02", "THEORY", "5"],
];
const SOURCE_SECTIONS = [
  ["D01-Y3-S5-A", "D01", "2026-27", "3", "5", "A"],
  ["D02-Y3-S5-A", "D02", "2026-27", "3", "5", "A"],
];
const SOURCE_ROOMS = [
  ["D01-R101", "D01", "CSD Room 101", "CLASSROOM", "60"],
  ["D01-LAB1", "D01", "CSD Computer Lab 1", "LAB", "30"],
  ["D01-STUDIO1", "D01", "CSD Design Studio", "STUDIO", "30"],
  ["D02-R201", "D02", "AI Room 201", "CLASSROOM", "60"],
  ["D02-LAB1", "D02", "AI Computer Lab 1", "LAB", "30"],
];
const SOURCE_FACULTY_SUBJECTS = [
  ["U002", "D01S01", "D01"],
  ["U004", "D01S02", "D01"],
  ["U005", "D01S03", "D01"],
  ["U006", "D01S04", "D01"],
  ["U007", "D01S05", "D01"],
  ["U008", "D01S06", "D01"],
  ["U003", "D02S01", "D02"],
  ["U009", "D02S02", "D02"],
  ["U010", "D02S03", "D02"],
  ["U011", "D02S04", "D02"],
  ["U012", "D02S05", "D02"],
  ["U013", "D02S06", "D02"],
];
const SOURCE_TIMETABLE = [
  ["D01-MON-P1", "D01", "D01-Y3-S5-A", "D01S01", "U002", "Monday", "1", "09:00", "10:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-MON-P2", "D01", "D01-Y3-S5-A", "D01S02", "U004", "Monday", "2", "10:00", "11:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-MON-P3", "D01", "D01-Y3-S5-A", "D01S03", "U005", "Monday", "3", "11:15", "12:15", "D01-R101", "2026-27", "5", "True"],
  ["D01-MON-P4", "D01", "D01-Y3-S5-A", "D01S04", "U006", "Monday", "4", "12:15", "13:15", "D01-R101", "2026-27", "5", "True"],
  ["D01-MON-P5", "D01", "D01-Y3-S5-A", "D01S05", "U007", "Monday", "5", "14:00", "15:00", "D01-LAB1", "2026-27", "5", "True"],
  ["D01-MON-P6", "D01", "D01-Y3-S5-A", "D01S06", "U008", "Monday", "6", "15:00", "16:00", "D01-STUDIO1", "2026-27", "5", "True"],
  ["D01-TUE-P1", "D01", "D01-Y3-S5-A", "D01S02", "U004", "Tuesday", "1", "09:00", "10:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-TUE-P2", "D01", "D01-Y3-S5-A", "D01S03", "U005", "Tuesday", "2", "10:00", "11:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-TUE-P3", "D01", "D01-Y3-S5-A", "D01S04", "U006", "Tuesday", "3", "11:15", "12:15", "D01-R101", "2026-27", "5", "True"],
  ["D01-TUE-P4", "D01", "D01-Y3-S5-A", "D01S05", "U007", "Tuesday", "4", "12:15", "13:15", "D01-LAB1", "2026-27", "5", "True"],
  ["D01-TUE-P5", "D01", "D01-Y3-S5-A", "D01S06", "U008", "Tuesday", "5", "14:00", "15:00", "D01-STUDIO1", "2026-27", "5", "True"],
  ["D01-TUE-P6", "D01", "D01-Y3-S5-A", "D01S01", "U002", "Tuesday", "6", "15:00", "16:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-WED-P1", "D01", "D01-Y3-S5-A", "D01S03", "U005", "Wednesday", "1", "09:00", "10:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-WED-P2", "D01", "D01-Y3-S5-A", "D01S04", "U006", "Wednesday", "2", "10:00", "11:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-WED-P3", "D01", "D01-Y3-S5-A", "D01S05", "U007", "Wednesday", "3", "11:15", "12:15", "D01-LAB1", "2026-27", "5", "True"],
  ["D01-WED-P4", "D01", "D01-Y3-S5-A", "D01S06", "U008", "Wednesday", "4", "12:15", "13:15", "D01-STUDIO1", "2026-27", "5", "True"],
  ["D01-WED-P5", "D01", "D01-Y3-S5-A", "D01S01", "U002", "Wednesday", "5", "14:00", "15:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-WED-P6", "D01", "D01-Y3-S5-A", "D01S02", "U004", "Wednesday", "6", "15:00", "16:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-THU-P1", "D01", "D01-Y3-S5-A", "D01S04", "U006", "Thursday", "1", "09:00", "10:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-THU-P2", "D01", "D01-Y3-S5-A", "D01S05", "U007", "Thursday", "2", "10:00", "11:00", "D01-LAB1", "2026-27", "5", "True"],
  ["D01-THU-P3", "D01", "D01-Y3-S5-A", "D01S06", "U008", "Thursday", "3", "11:15", "12:15", "D01-STUDIO1", "2026-27", "5", "True"],
  ["D01-THU-P4", "D01", "D01-Y3-S5-A", "D01S01", "U002", "Thursday", "4", "12:15", "13:15", "D01-R101", "2026-27", "5", "True"],
  ["D01-THU-P5", "D01", "D01-Y3-S5-A", "D01S02", "U004", "Thursday", "5", "14:00", "15:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-THU-P6", "D01", "D01-Y3-S5-A", "D01S03", "U005", "Thursday", "6", "15:00", "16:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-FRI-P1", "D01", "D01-Y3-S5-A", "D01S05", "U007", "Friday", "1", "09:00", "10:00", "D01-LAB1", "2026-27", "5", "True"],
  ["D01-FRI-P2", "D01", "D01-Y3-S5-A", "D01S06", "U008", "Friday", "2", "10:00", "11:00", "D01-STUDIO1", "2026-27", "5", "True"],
  ["D01-FRI-P3", "D01", "D01-Y3-S5-A", "D01S01", "U002", "Friday", "3", "11:15", "12:15", "D01-R101", "2026-27", "5", "True"],
  ["D01-FRI-P4", "D01", "D01-Y3-S5-A", "D01S02", "U004", "Friday", "4", "12:15", "13:15", "D01-R101", "2026-27", "5", "True"],
  ["D01-FRI-P5", "D01", "D01-Y3-S5-A", "D01S03", "U005", "Friday", "5", "14:00", "15:00", "D01-R101", "2026-27", "5", "True"],
  ["D01-FRI-P6", "D01", "D01-Y3-S5-A", "D01S04", "U006", "Friday", "6", "15:00", "16:00", "D01-R101", "2026-27", "5", "True"],
  ["D02-MON-P1", "D02", "D02-Y3-S5-A", "D02S01", "U003", "Monday", "1", "09:00", "10:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-MON-P2", "D02", "D02-Y3-S5-A", "D02S02", "U009", "Monday", "2", "10:00", "11:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-MON-P3", "D02", "D02-Y3-S5-A", "D02S03", "U010", "Monday", "3", "11:15", "12:15", "D02-R201", "2026-27", "5", "True"],
  ["D02-MON-P4", "D02", "D02-Y3-S5-A", "D02S04", "U011", "Monday", "4", "12:15", "13:15", "D02-R201", "2026-27", "5", "True"],
  ["D02-MON-P5", "D02", "D02-Y3-S5-A", "D02S05", "U012", "Monday", "5", "14:00", "15:00", "D02-LAB1", "2026-27", "5", "True"],
  ["D02-MON-P6", "D02", "D02-Y3-S5-A", "D02S06", "U013", "Monday", "6", "15:00", "16:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-TUE-P1", "D02", "D02-Y3-S5-A", "D02S02", "U009", "Tuesday", "1", "09:00", "10:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-TUE-P2", "D02", "D02-Y3-S5-A", "D02S03", "U010", "Tuesday", "2", "10:00", "11:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-TUE-P3", "D02", "D02-Y3-S5-A", "D02S04", "U011", "Tuesday", "3", "11:15", "12:15", "D02-R201", "2026-27", "5", "True"],
  ["D02-TUE-P4", "D02", "D02-Y3-S5-A", "D02S05", "U012", "Tuesday", "4", "12:15", "13:15", "D02-LAB1", "2026-27", "5", "True"],
  ["D02-TUE-P5", "D02", "D02-Y3-S5-A", "D02S06", "U013", "Tuesday", "5", "14:00", "15:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-TUE-P6", "D02", "D02-Y3-S5-A", "D02S01", "U003", "Tuesday", "6", "15:00", "16:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-WED-P1", "D02", "D02-Y3-S5-A", "D02S03", "U010", "Wednesday", "1", "09:00", "10:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-WED-P2", "D02", "D02-Y3-S5-A", "D02S04", "U011", "Wednesday", "2", "10:00", "11:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-WED-P3", "D02", "D02-Y3-S5-A", "D02S05", "U012", "Wednesday", "3", "11:15", "12:15", "D02-LAB1", "2026-27", "5", "True"],
  ["D02-WED-P4", "D02", "D02-Y3-S5-A", "D02S06", "U013", "Wednesday", "4", "12:15", "13:15", "D02-R201", "2026-27", "5", "True"],
  ["D02-WED-P5", "D02", "D02-Y3-S5-A", "D02S01", "U003", "Wednesday", "5", "14:00", "15:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-WED-P6", "D02", "D02-Y3-S5-A", "D02S02", "U009", "Wednesday", "6", "15:00", "16:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-THU-P1", "D02", "D02-Y3-S5-A", "D02S04", "U011", "Thursday", "1", "09:00", "10:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-THU-P2", "D02", "D02-Y3-S5-A", "D02S05", "U012", "Thursday", "2", "10:00", "11:00", "D02-LAB1", "2026-27", "5", "True"],
  ["D02-THU-P3", "D02", "D02-Y3-S5-A", "D02S06", "U013", "Thursday", "3", "11:15", "12:15", "D02-R201", "2026-27", "5", "True"],
  ["D02-THU-P4", "D02", "D02-Y3-S5-A", "D02S01", "U003", "Thursday", "4", "12:15", "13:15", "D02-R201", "2026-27", "5", "True"],
  ["D02-THU-P5", "D02", "D02-Y3-S5-A", "D02S02", "U009", "Thursday", "5", "14:00", "15:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-THU-P6", "D02", "D02-Y3-S5-A", "D02S03", "U010", "Thursday", "6", "15:00", "16:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-FRI-P1", "D02", "D02-Y3-S5-A", "D02S05", "U012", "Friday", "1", "09:00", "10:00", "D02-LAB1", "2026-27", "5", "True"],
  ["D02-FRI-P2", "D02", "D02-Y3-S5-A", "D02S06", "U013", "Friday", "2", "10:00", "11:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-FRI-P3", "D02", "D02-Y3-S5-A", "D02S01", "U003", "Friday", "3", "11:15", "12:15", "D02-R201", "2026-27", "5", "True"],
  ["D02-FRI-P4", "D02", "D02-Y3-S5-A", "D02S02", "U009", "Friday", "4", "12:15", "13:15", "D02-R201", "2026-27", "5", "True"],
  ["D02-FRI-P5", "D02", "D02-Y3-S5-A", "D02S03", "U010", "Friday", "5", "14:00", "15:00", "D02-R201", "2026-27", "5", "True"],
  ["D02-FRI-P6", "D02", "D02-Y3-S5-A", "D02S04", "U011", "Friday", "6", "15:00", "16:00", "D02-R201", "2026-27", "5", "True"],
];

const SOURCE_USER_IDS = ["U001", "U002", "U003", "U004", "U005", "U006", "U007", "U008", "U009", "U010", "U011", "U012", "U013", "U014", "U015", "U016", "U017", "U018", "U019", "U020", "U021", "U022", "U023", "U024", "U025", "U026", "U027", "U028", "U029", "U030", "U031", "U032", "U033"];

const sourceFacultyById = new Map(SOURCE_FACULTY.map(([id, name, email, role, departmentId]) => [
  id,
  { id, name, email, role, departmentId },
]));
const sourceDepartmentsById = new Map(SOURCE_DEPARTMENTS.map(([id, name, hodUserId]) => [
  id,
  { id, name, hodUserId, hodName: sourceFacultyById.get(hodUserId)?.name },
]));
const sourceSubjectsById = new Map(SOURCE_SUBJECTS.map(([id, name, departmentId, type, semester]) => [
  id,
  { id, name, departmentId, type, semester: Number(semester) },
]));
const sourceSectionsById = new Map(SOURCE_SECTIONS.map(([id, departmentId, academicYear, studentYear, semester, name]) => [
  id,
  { id, departmentId, academicYear, studentYear: Number(studentYear), semester: Number(semester), name },
]));
const sourceRoomsById = new Map(SOURCE_ROOMS.map(([id, departmentId, name, type, capacity]) => [
  id,
  { id, departmentId, name, type, capacity: Number(capacity) },
]));

export const DEMO_USER_IDS = SOURCE_USER_IDS;
export const DEMO_DEPARTMENTS = [...sourceDepartmentsById.values()];
export const DEMO_FACULTY = [...sourceFacultyById.values()];
export const DEMO_SUBJECTS = [...sourceSubjectsById.values()];
export const DEMO_SECTIONS = [...sourceSectionsById.values()];
export const DEMO_ROOMS = [...sourceRoomsById.values()];
export const DEMO_FACULTY_SUBJECTS = SOURCE_FACULTY_SUBJECTS.map(([facultyId, subjectId, departmentId]) => ({
  facultyId,
  subjectId,
  departmentId,
}));

export const WEEKDAYS = [...new Set(SOURCE_TIMETABLE.map((row) => row[5]))].map((name, index) => ({
  value: index + 1,
  name,
  shortName: name.slice(0, 3),
}));

export const TIMETABLE_DEMO_CLASSES = SOURCE_TIMETABLE.map((row) => {
  const [id, departmentId, sectionId, subjectId, facultyId, dayOfWeek, period, startTime, endTime, roomId, academicYear, semester, isDemoData] = row;
  const department = sourceDepartmentsById.get(departmentId);
  const section = sourceSectionsById.get(sectionId);
  const subject = sourceSubjectsById.get(subjectId);
  const faculty = sourceFacultyById.get(facultyId);
  const room = sourceRoomsById.get(roomId);

  return {
    id,
    timetableEntryId: id,
    departmentId,
    departmentName: department?.name,
    sectionId,
    section: section?.name,
    sectionName: section?.name,
    subjectId,
    subject: subject?.name,
    subjectName: subject?.name,
    subjectCode: subject?.id,
    subjectType: subject?.type,
    classType: subject?.type,
    facultyId,
    facultyName: faculty?.name,
    weekday: WEEKDAYS.find((day) => day.name === dayOfWeek)?.value,
    dayOfWeek,
    period: Number(period),
    startTime,
    endTime,
    roomId,
    room: room?.name,
    roomName: room?.name,
    roomType: room?.type,
    academicYear,
    studentYear: section?.studentYear,
    semester: Number(semester),
    isDemoData: isDemoData.toLowerCase() === "true",
  };
});

const periodsByNumber = new Map();
for (const classItem of TIMETABLE_DEMO_CLASSES) {
  if (!periodsByNumber.has(classItem.period)) {
    periodsByNumber.set(classItem.period, {
      number: classItem.period,
      start: classItem.startTime,
      end: classItem.endTime,
    });
  }
}
export const TIMETABLE_PERIODS = [...periodsByNumber.values()].sort((left, right) => left.number - right.number);

function minutesFromTime(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export const TIMETABLE_BREAKS = TIMETABLE_PERIODS.slice(0, -1).flatMap((period, index) => {
  const nextPeriod = TIMETABLE_PERIODS[index + 1];
  return minutesFromTime(period.end) < minutesFromTime(nextPeriod.start)
    ? [{ afterPeriod: period.number, name: "Break", start: period.end, end: nextPeriod.start }]
    : [];
});

export const DEMO_SEMESTERS = [...new Set(DEMO_SECTIONS.map((section) => section.semester))].sort((left, right) => left - right);
