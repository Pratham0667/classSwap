import csv
from pathlib import Path
from collections import Counter, defaultdict

ROOT = Path(__file__).resolve().parent


def read(filename):
    with (ROOT / filename).open(
        newline="", encoding="utf-8-sig"
    ) as file:
        return list(csv.DictReader(file))


def require(condition, message, errors):
    if not condition:
        errors.append(message)


def main():
    errors = []

    users = read("users.csv")
    sections = read("sections.csv")
    subjects = read("subjects.csv")
    rooms = read("rooms.csv")
    faculty_subjects = read("faculty_subjects.csv")
    allocations = read("allocations.csv")
    timetable = read("timetable.csv")

    # Expected dataset size
    expected_counts = {
        "users": (users, 33),
        "sections": (sections, 2),
        "subjects": (subjects, 18),
        "rooms": (rooms, 4),
        "faculty_subjects": (faculty_subjects, 18),
        "allocations": (allocations, 18),
        "timetable": (timetable, 62),
    }

    for name, (records, expected) in expected_counts.items():
        require(
            len(records) == expected,
            f"{name}: expected {expected}, got {len(records)}",
            errors,
        )

    # Account validation
    user_ids = [u["user_id"] for u in users]
    emails = [u["email"].lower() for u in users]

    require(len(user_ids) == len(set(user_ids)), "Duplicate user IDs", errors)
    require(len(emails) == len(set(emails)), "Duplicate user emails", errors)

    user_map = {u["user_id"]: u for u in users}

    role_counts = Counter(u["role"] for u in users)
    require(
        role_counts == {
            "dean": 1,
            "hod": 2,
            "faculty": 10,
            "student": 20,
        },
        f"Unexpected role distribution: {dict(role_counts)}",
        errors,
    )

    # Section validation
    section_map = {s["section_id"]: s for s in sections}

    require(
        len(section_map) == len(sections),
        "Duplicate section IDs",
        errors,
    )

    expected_sections = {
        ("D01", "5", "10"),
        ("D02", "5", "10"),
    }

    actual_sections = {
        (s["department_id"], s["semester"], s["strength"])
        for s in sections
    }

    require(
        actual_sections == expected_sections,
        "Unexpected section department/semester/strength",
        errors,
    )

    # Subject validation
    subject_map = {s["subject_id"]: s for s in subjects}

    require(
        len(subject_map) == len(subjects),
        "Duplicate subject IDs",
        errors,
    )

    for subject in subjects:
        require(
            subject["kind"] in {"theory", "lab", "project"},
            f"Invalid subject kind: {subject['subject_id']}",
            errors,
        )

    # Room validation
    room_map = {r["room_id"]: r for r in rooms}

    require(
        len(room_map) == len(rooms),
        "Duplicate room IDs",
        errors,
    )

    # Faculty identity and department validation
    for mapping in faculty_subjects + allocations + timetable:
        uid = mapping["faculty_user_id"]

        require(uid in user_map, f"Unknown faculty ID: {uid}", errors)

        if uid in user_map:
            user = user_map[uid]

            require(
                user["role"] == "faculty",
                f"{uid} is not a faculty account",
                errors,
            )
            require(
                user["email"].lower() == mapping["faculty_email"].lower(),
                f"Faculty email mismatch: {uid}",
                errors,
            )

            if "department_id" in mapping:
                expected_department = {
                    "Computer Science and Design": "D01",
                    "Artificial Intelligence": "D02",
                }.get(user["department"])

                if expected_department:
                    require(
                        expected_department == mapping["department_id"],
                        f"Faculty department mismatch: {uid}",
                        errors,
                    )

    # Student section validation
    student_counts = Counter()

    for user in users:
        if user["role"] == "student":
            sid = user["section_id"]

            require(
                sid in section_map,
                f"Invalid student section: {user['user_id']}",
                errors,
            )

            if sid in section_map:
                student_counts[sid] += 1
                section = section_map[sid]

                expected_department = {
                    "D01": "Computer Science and Design",
                    "D02": "Artificial Intelligence",
                }.get(section["department_id"])

                require(
                    user["department"] == expected_department,
                    f"Student department mismatch: {user['user_id']}",
                    errors,
                )

    for sid in section_map:
        require(
            student_counts[sid] == 10,
            f"{sid}: expected 10 students, got {student_counts[sid]}",
            errors,
        )

    # Faculty-subject authorization
    authorized = set()

    for mapping in faculty_subjects:
        uid = mapping["faculty_user_id"]
        subject_id = mapping["subject_id"]

        require(
            subject_id in subject_map,
            f"Unknown subject in faculty mapping: {subject_id}",
            errors,
        )

        key = (uid, subject_id)
        require(key not in authorized, f"Duplicate faculty mapping: {key}", errors)
        authorized.add(key)

        if subject_id in subject_map and uid in user_map:
            require(
                mapping["department_id"] == subject_map[subject_id]["department_id"],
                f"Faculty-subject department mismatch: {key}",
                errors,
            )

    # Allocation validation
    allocation_keys = set()

    for allocation in allocations:
        uid = allocation["faculty_user_id"]
        subject_id = allocation["subject_id"]
        sid = allocation["section_id"]

        require(subject_id in subject_map, f"Unknown allocated subject: {subject_id}", errors)
        require(sid in section_map, f"Unknown allocated section: {sid}", errors)

        key = (uid, subject_id)
        require(key in authorized, f"Allocation lacks faculty authorization: {key}", errors)

        allocation_key = (uid, subject_id, sid)
        require(
            allocation_key not in allocation_keys,
            f"Duplicate allocation: {allocation_key}",
            errors,
        )
        allocation_keys.add(allocation_key)

        if subject_id in subject_map and sid in section_map:
            subject = subject_map[subject_id]
            section = section_map[sid]

            require(
                allocation["department_id"] == subject["department_id"]
                == section["department_id"],
                f"Allocation department mismatch: {allocation_key}",
                errors,
            )
            require(
                allocation["semester"] == section["semester"],
                f"Allocation semester mismatch: {allocation_key}",
                errors,
            )

    # Timetable validation
    section_slots = set()
    faculty_slots = set()
    room_slots = set()
    subject_hours = Counter()
    grouped_sessions = defaultdict(list)

    day_names = {
        0: "Monday",
        1: "Tuesday",
        2: "Wednesday",
        3: "Thursday",
        4: "Friday",
        5: "Saturday",
    }

    for entry in timetable:
        sid = entry["section_id"]
        subject_id = entry["subject_id"]
        uid = entry["faculty_user_id"]
        rid = entry["room_id"]

        require(sid in section_map, f"Unknown timetable section: {sid}", errors)
        require(subject_id in subject_map, f"Unknown timetable subject: {subject_id}", errors)
        require(rid in room_map, f"Unknown timetable room: {rid}", errors)

        if sid not in section_map or subject_id not in subject_map or rid not in room_map:
            continue

        section = section_map[sid]
        subject = subject_map[subject_id]
        room = room_map[rid]

        require(
            entry["department_id"] == section["department_id"]
            == subject["department_id"]
            == room["department_id"],
            f"Timetable department mismatch: {sid}, {subject_id}",
            errors,
        )

        require(
            entry["course_code"] == subject["course_code"],
            f"Course code mismatch: {subject_id}",
            errors,
        )

        require(
            entry["subject_kind"] == subject["kind"],
            f"Subject kind mismatch: {subject_id}",
            errors,
        )

        try:
            day = int(entry["day_of_week"])
            period = int(entry["period_no"])
        except ValueError:
            errors.append(f"Invalid day/period: {entry}")
            continue

        require(0 <= day <= 5, f"Invalid day: {day}", errors)
        require(
            1 <= period <= (4 if day == 5 else 7),
            f"Invalid period: {day}/{period}",
            errors,
        )

        require(
            entry["day_name"] == day_names.get(day),
            f"Day name mismatch: {entry}",
            errors,
        )

        require(
            room["capacity"] and int(room["capacity"]) >= int(section["strength"]),
            f"Room capacity too small: {rid}",
            errors,
        )

        if subject["kind"] == "lab":
            require(
                room["room_type"] == "lab",
                f"Lab subject assigned to non-lab room: {rid}",
                errors,
            )

        if subject["kind"] == "theory":
            require(
                room["room_type"] == "class",
                f"Theory subject assigned to non-class room: {rid}",
                errors,
            )

        section_key = (sid, day, period)
        faculty_key = (uid, day, period)
        room_key = (rid, day, period)

        require(section_key not in section_slots, f"Section conflict: {section_key}", errors)
        require(faculty_key not in faculty_slots, f"Faculty conflict: {faculty_key}", errors)
        require(room_key not in room_slots, f"Room conflict: {room_key}", errors)

        section_slots.add(section_key)
        faculty_slots.add(faculty_key)
        room_slots.add(room_key)

        require(
            (uid, subject_id) in authorized,
            f"Unauthorized timetable teaching: {uid}, {subject_id}",
            errors,
        )

        require(
            (uid, subject_id, sid) in allocation_keys,
            f"Timetable entry has no allocation: {uid}, {subject_id}, {sid}",
            errors,
        )

        subject_hours[(sid, subject["course_code"])] += 1
        grouped_sessions[(sid, subject_id, day)].append(period)

    # Expected weekly periods for each section
    expected_hours = {
        "BCS501": 4,
        "BCS502": 4,
        "BCS503": 4,
        "BCS515B": 3,
        "BRMK557": 2,
        "BCS508": 2,
        "BCGL504": 4,
        "BCS502L": 4,
        "BCG586": 4,
        "BAI515A": 3,
        "BAIL504": 4,
        "BAI586": 4,
    }

    for section in sections:
        sid = section["section_id"]
        department = section["department_id"]

        department_subjects = {
            s["course_code"]
            for s in subjects
            if s["department_id"] == department
        }

        for course_code in department_subjects:
            expected = expected_hours.get(course_code)

            require(
                expected is not None,
                f"No weekly-hour rule for {course_code}",
                errors,
            )

            if expected is not None:
                actual = subject_hours[(sid, course_code)]
                require(
                    actual == expected,
                    f"{sid} {course_code}: expected {expected} periods, got {actual}",
                    errors,
                )

    # Labs and projects must form consecutive double-period blocks
    for (sid, subject_id, day), periods in grouped_sessions.items():
        subject = subject_map[subject_id]

        if subject["kind"] not in {"lab", "project"}:
            continue

        periods.sort()

        runs = []
        current = []

        for period in periods:
            if current and period != current[-1] + 1:
                runs.append(current)
                current = []
            current.append(period)

        if current:
            runs.append(current)

        for run in runs:
            require(
                len(run) == 2,
                f"{sid} {subject_id} on day {day}: expected a double block, got {run}",
                errors,
            )

    # Final report
    if errors:
        print("FAIL: V2 dataset validation")
        for error in errors:
            print("-", error)
        raise SystemExit(1)

    print("PASS: Complete V2 dataset validation")
    print("Users:", len(users))
    print("Sections:", len(sections))
    print("Subjects:", len(subjects))
    print("Rooms:", len(rooms))
    print("Faculty-subject mappings:", len(faculty_subjects))
    print("Allocations:", len(allocations))
    print("Timetable entries:", len(timetable))
    print("Student-section relationships: PASS")
    print("Faculty authorization: PASS")
    print("Department isolation: PASS")
    print("Room capacity and compatibility: PASS")
    print("Weekly subject hours: PASS")
    print("Double-period sessions: PASS")
    print("Section/faculty/room conflicts: PASS")


if __name__ == "__main__":
    main()

