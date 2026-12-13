import {
  DEMO_DEPARTMENTS,
  DEMO_FACULTY,
  DEMO_FACULTY_SUBJECTS,
  DEMO_ROOMS,
  DEMO_SECTIONS,
  DEMO_SEMESTERS,
  DEMO_SUBJECTS,
  DEMO_USER_IDS,
  TIMETABLE_DEMO_CLASSES,
  TIMETABLE_PERIODS,
  WEEKDAYS,
} from "../constants/timetableDemoData.js";

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function minutesFromTime(time) {
  if (typeof time !== "string" || !TIME_PATTERN.test(time)) return null;

  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function classTimeRange(classItem) {
  return {
    start: minutesFromTime(classItem.startTime),
    end: minutesFromTime(classItem.endTime),
  };
}

function timeRangesOverlap(left, right) {
  const leftRange = classTimeRange(left);
  const rightRange = classTimeRange(right);
  if (
    leftRange.start === null
    || leftRange.end === null
    || rightRange.start === null
    || rightRange.end === null
    || leftRange.end <= leftRange.start
    || rightRange.end <= rightRange.start
  ) {
    return false;
  }

  return leftRange.start < rightRange.end && rightRange.start < leftRange.end;
}

export function getTimetableConflicts(classes) {
  const byClassId = new Map();
  const issues = [];

  function addConflict(left, right, type, reason) {
    byClassId.set(left.id, [...(byClassId.get(left.id) ?? []), reason]);
    byClassId.set(right.id, [...(byClassId.get(right.id) ?? []), reason]);
    issues.push({
      type,
      classIds: [left.id, right.id],
      message: `${left.id} and ${right.id} have a ${reason.toLowerCase()}.`,
    });
  }

  for (let leftIndex = 0; leftIndex < classes.length; leftIndex += 1) {
    const left = classes[leftIndex];

    for (let rightIndex = leftIndex + 1; rightIndex < classes.length; rightIndex += 1) {
      const right = classes[rightIndex];
      if (left.weekday !== right.weekday || !timeRangesOverlap(left, right)) continue;

      if (left.facultyId && left.facultyId === right.facultyId) {
        addConflict(left, right, "faculty-overlap", "Faculty overlap");
      }
      if (left.roomId && left.roomId === right.roomId) {
        addConflict(left, right, "room-overlap", "Room overlap");
      }
      if (left.sectionId && left.sectionId === right.sectionId) {
        addConflict(left, right, "section-overlap", "Section overlap");
      }
    }
  }

  return { byClassId, issues };
}

export function validateTimetable(classes = TIMETABLE_DEMO_CLASSES) {
  const issues = [];
  const departmentsById = new Map(DEMO_DEPARTMENTS.map((department) => [department.id, department]));
  const facultyById = new Map(DEMO_FACULTY.map((faculty) => [faculty.id, faculty]));
  const subjectsById = new Map(DEMO_SUBJECTS.map((subject) => [subject.id, subject]));
  const sectionsById = new Map(DEMO_SECTIONS.map((section) => [section.id, section]));
  const roomsById = new Map(DEMO_ROOMS.map((room) => [room.id, room]));
  const facultySubjectKeys = new Set(DEMO_FACULTY_SUBJECTS.map(
    ({ facultyId, subjectId, departmentId }) => `${facultyId}|${subjectId}|${departmentId}`,
  ));
  const classIds = new Set();
  const duplicateKeys = new Map();

  for (const classItem of classes) {
    const classId = classItem.id || "(missing id)";
    const related = {
      department: departmentsById.get(classItem.departmentId),
      faculty: facultyById.get(classItem.facultyId),
      subject: subjectsById.get(classItem.subjectId),
      section: sectionsById.get(classItem.sectionId),
      room: roomsById.get(classItem.roomId),
    };
    const missingReferences = Object.entries(related)
      .filter(([, reference]) => !reference)
      .map(([name]) => name);

    if (
      missingReferences.length > 0
      || !DEMO_USER_IDS.includes(classItem.facultyId)
      || !facultySubjectKeys.has(`${classItem.facultyId}|${classItem.subjectId}|${classItem.departmentId}`)
    ) {
      issues.push({
        type: "invalid-foreign-key",
        classIds: [classId],
        message: `${classId} has invalid references: ${[
          ...missingReferences,
          ...(!DEMO_USER_IDS.includes(classItem.facultyId) ? ["user"] : []),
          ...(!facultySubjectKeys.has(`${classItem.facultyId}|${classItem.subjectId}|${classItem.departmentId}`) ? ["faculty subject assignment"] : []),
        ].join(", ") || "faculty subject assignment"}.`,
      });
    }

    const departmentMismatches = [];
    if (related.section && related.section.departmentId !== classItem.departmentId) departmentMismatches.push("section");
    if (related.subject && related.subject.departmentId !== classItem.departmentId) departmentMismatches.push("subject");
    if (related.faculty && related.faculty.departmentId !== classItem.departmentId) departmentMismatches.push("faculty");
    if (related.room && related.room.departmentId !== classItem.departmentId) departmentMismatches.push("room");
    if (related.section && related.section.semester !== Number(classItem.semester)) departmentMismatches.push("section semester");
    if (related.subject && related.subject.semester !== Number(classItem.semester)) departmentMismatches.push("subject semester");
    if (related.section && related.section.academicYear !== classItem.academicYear) departmentMismatches.push("academic year");

    if (departmentMismatches.length > 0) {
      issues.push({
        type: "department-mismatch",
        classIds: [classId],
        message: `${classId} mismatches its ${departmentMismatches.join(", ")}.`,
      });
    }

    const invalidFields = [];
    if (!classItem.id) invalidFields.push("id");
    if (!hasText(classItem.departmentName) || classItem.departmentName !== related.department?.name) invalidFields.push("department name");
    if (!hasText(classItem.subject) || classItem.subject !== related.subject?.name) invalidFields.push("subject name");
    if (classItem.subjectCode !== related.subject?.id) invalidFields.push("subject code");
    if (classItem.subjectType !== related.subject?.type) invalidFields.push("subject type");
    if (!hasText(classItem.section) || classItem.section !== related.section?.name) invalidFields.push("section name");
    if (!hasText(classItem.facultyName) || classItem.facultyName !== related.faculty?.name) invalidFields.push("faculty name");
    if (!hasText(classItem.room) || classItem.room !== related.room?.name) invalidFields.push("room name");
    if (!["THEORY", "LAB", "STUDIO"].includes(classItem.classType)) invalidFields.push("class type");
    if (!WEEKDAYS.some((day) => day.value === Number(classItem.weekday) && day.name === classItem.dayOfWeek)) invalidFields.push("weekday");
    if (!DEMO_SEMESTERS.includes(Number(classItem.semester))) invalidFields.push("semester");

    if (invalidFields.length > 0) {
      issues.push({
        type: "invalid-class-data",
        classIds: [classId],
        message: `${classId} has invalid ${invalidFields.join(", ")}.`,
      });
    }

    if (classIds.has(classItem.id)) {
      issues.push({
        type: "duplicate-id",
        classIds: [classId],
        message: `Class id ${classId} is used more than once.`,
      });
    }
    classIds.add(classItem.id);

    const period = TIMETABLE_PERIODS.find((item) => item.number === Number(classItem.period));
    const start = minutesFromTime(classItem.startTime);
    const end = minutesFromTime(classItem.endTime);
    if (
      !period
      || start === null
      || end === null
      || end <= start
      || classItem.startTime !== period.start
      || classItem.endTime !== period.end
    ) {
      issues.push({
        type: "invalid-time-range",
        classIds: [classId],
        message: `${classId} must have a valid start and end time matching its period.`,
      });
    }

    const duplicateKey = JSON.stringify([
      classItem.dayOfWeek,
      classItem.period,
      classItem.sectionId,
      classItem.facultyId,
      classItem.roomId,
    ]);
    const duplicateOf = duplicateKeys.get(duplicateKey);
    if (duplicateOf) {
      issues.push({
        type: "duplicate-entry",
        classIds: [duplicateOf, classId],
        message: `${classId} duplicates ${duplicateOf} by day, period, section, faculty, and room.`,
      });
    } else {
      duplicateKeys.set(duplicateKey, classId);
    }
  }

  issues.push(...getTimetableConflicts(classes).issues);
  return issues;
}
