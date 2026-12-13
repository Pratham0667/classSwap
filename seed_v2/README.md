# ClassSwap seed_v2 academic CSVs

These files are an academic-data draft for the existing seed_v2 accounts.

Confirmed configuration:
- Departments: D01 CSD; D02 Artificial Intelligence (AIML)
- Semester: 5 for both
- Sections: CSD-5A and AIML-5A, 10 students each
- Electives: CSD BCS515B; AIML BAI515A
- Faculty allocation and subject mapping remain within each department.
- Interdepartmental faculty substitution is out of scope.

Files:
- sections.csv
- subjects.csv
- rooms.csv
- faculty_subjects.csv
- allocations.csv

Important:
1. These files use additional ID/code columns for traceability. They are NOT guaranteed to match the existing backend seed loader's CSV headers.
2. Subject/course details were drafted from the subject list discussed and selected in this conversation. Verify every course code, title, category and lab component against the official VTU 2022 CSD/AIML 5th-semester scheme before production use.
3. `project` is used as a kind for mini-project; your SQLAlchemy Subject.kind constraint may only accept `theory` or `lab`. The loader must map project records appropriately or the schema must be intentionally extended. Do not seed these rows into the current schema without that decision.
4. Room capacities and room names are demo assumptions.
5. Faculty-subject mapping is a proposed demo allocation, not an official college teaching assignment.
6. No timetable, absence or substitution records are included yet.
7. No existing files or database were modified.
