from __future__ import annotations
import argparse, csv, secrets, string, sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from dotenv import dotenv_values
from sqlalchemy import create_engine, inspect, text

ROOT = Path(__file__).resolve().parents[2]
SEED_DIR = ROOT / "seed_v2"
DEPARTMENTS = {"D01": "Computer Science and Design", "D02": "Artificial Intelligence"}
CSV_FILES = {
    "users": "users.csv", "sections": "sections.csv", "subjects": "subjects.csv",
    "rooms": "rooms.csv", "faculty_subjects": "faculty_subjects.csv",
    "allocations": "allocations.csv", "timetable": "timetable.csv",
}
DELETE_ORDER = [
    "substitutions", "absences", "faculty_allocations", "faculty_subjects",
    "timetable", "admin_chain", "leaves", "password_reset_tokens",
    "login_attempts", "totp_backup_codes", "users", "sections", "subjects", "rooms",
]
EXPECTED_TABLES = set(DELETE_ORDER) | {"alembic_version", "audit_log"}

def read_csv(filename):
    path = SEED_DIR / filename
    if not path.is_file():
        raise ValueError(f"Missing required file: {path}")
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))

def require_columns(rows, filename, required):
    if not rows:
        raise ValueError(f"{filename} contains no data rows")
    missing = set(required) - set(rows[0])
    if missing:
        raise ValueError(f"{filename} missing columns: {sorted(missing)}")

def unique_values(rows, key, filename):
    values = [r[key].strip() for r in rows]
    if any(not v for v in values):
        raise ValueError(f"{filename}: blank {key}")
    duplicates = [v for v, n in Counter(values).items() if n > 1]
    if duplicates:
        raise ValueError(f"{filename}: duplicate {key}: {duplicates}")
    return set(values)

def load_and_validate():
    data = {k: read_csv(v) for k, v in CSV_FILES.items()}
    required = {
        "users": {"user_id","name","email","role","department","teaches","section_id"},
        "sections": {"section_id","section_name","department_id","semester","strength"},
        "subjects": {"subject_id","department_id","course_code","subject_name","kind"},
        "rooms": {"room_id","room_name","room_type","department_id","capacity"},
        "faculty_subjects": {"faculty_user_id","faculty_email","department_id","subject_id","course_code"},
        "allocations": {"faculty_user_id","faculty_email","department_id","semester","section_id","subject_id","course_code"},
        "timetable": {"section_id","department_id","day_of_week","day_name","period_no","subject_id","course_code","subject_kind","faculty_user_id","faculty_email","room_id"},
    }
    for k, cols in required.items():
        require_columns(data[k], CSV_FILES[k], cols)

    user_ids = unique_values(data["users"], "user_id", "users.csv")
    unique_values(data["users"], "email", "users.csv")
    section_ids = unique_values(data["sections"], "section_id", "sections.csv")
    subject_ids = unique_values(data["subjects"], "subject_id", "subjects.csv")
    room_ids = unique_values(data["rooms"], "room_id", "rooms.csv")
    user_by_id = {r["user_id"].strip(): r for r in data["users"]}

    for r in data["sections"]:
        if r["department_id"] not in DEPARTMENTS: raise ValueError(f"Unknown department {r['department_id']}")
        int(r["semester"]); int(r["strength"])
    for r in data["subjects"]:
        if r["department_id"] not in DEPARTMENTS or r["kind"] not in {"theory","lab","project"}:
            raise ValueError(f"Invalid subject row: {r}")
    for r in data["rooms"]:
        if r["department_id"] not in DEPARTMENTS or r["room_type"] not in {"class","lab"}:
            raise ValueError(f"Invalid room row: {r}")
        int(r["capacity"])
    for r in data["users"]:
        if r["role"] not in {"faculty","hod","dean","student","super_admin"}:
            raise ValueError(f"Invalid role for {r['user_id']}")
        if r["teaches"].strip().lower() not in {"true","false","1","0","yes","no"}:
            raise ValueError(f"Invalid teaches value for {r['user_id']}")
        sid = r["section_id"].strip()
        if sid and sid not in section_ids: raise ValueError(f"Unknown user section {sid}")

    for r in data["faculty_subjects"] + data["allocations"]:
        uid, sid = r["faculty_user_id"].strip(), r["subject_id"].strip()
        if uid not in user_ids or sid not in subject_ids: raise ValueError(f"Bad faculty/subject reference {uid}/{sid}")
        if user_by_id[uid]["role"] != "faculty": raise ValueError(f"{uid} is not faculty")
        if user_by_id[uid]["email"].strip().lower() != r["faculty_email"].strip().lower():
            raise ValueError(f"Faculty email mismatch for {uid}")
    for r in data["allocations"]:
        if r["section_id"].strip() not in section_ids: raise ValueError(f"Unknown allocation section {r['section_id']}")
        int(r["semester"])

    for r in data["timetable"]:
        if r["section_id"] not in section_ids or r["subject_id"] not in subject_ids:
            raise ValueError("Timetable references unknown section/subject")
        if r["faculty_user_id"] not in user_ids or r["room_id"] not in room_ids:
            raise ValueError("Timetable references unknown faculty/room")
        if user_by_id[r["faculty_user_id"]]["email"].strip().lower() != r["faculty_email"].strip().lower():
            raise ValueError(f"Timetable faculty email mismatch: {r['faculty_user_id']}")
        day, period = int(r["day_of_week"]), int(r["period_no"])
        if not 0 <= day <= 5 or not 1 <= period <= 7: raise ValueError("Invalid timetable day/period")
    for keys in [("section_id","day_of_week","period_no"),
                 ("faculty_user_id","day_of_week","period_no"),
                 ("room_id","day_of_week","period_no")]:
        seen = set()
        for r in data["timetable"]:
            key = tuple(r[k] for k in keys)
            if key in seen: raise ValueError(f"Timetable conflict on {keys}: {key}")
            seen.add(key)
    return data

def as_bool(v):
    return v.strip().lower() in {"true","1","yes"}

def temp_password(length=20):
    alphabet = string.ascii_letters + string.digits + "!@#$%*-_"
    chars = [secrets.choice(string.ascii_lowercase), secrets.choice(string.ascii_uppercase),
             secrets.choice(string.digits), secrets.choice("!@#$%*-_")]
    chars += [secrets.choice(alphabet) for _ in range(length-len(chars))]
    secrets.SystemRandom().shuffle(chars)
    return "".join(chars)

def main():
    p = argparse.ArgumentParser(description="Replace ClassSwap demo data using seed_v2 only.")
    p.add_argument("--apply", action="store_true")
    p.add_argument("--confirm-demo-replacement", action="store_true")
    args = p.parse_args()
    if args.apply and not args.confirm_demo_replacement:
        raise SystemExit("Refusing write: add --confirm-demo-replacement after reviewing dry-run.")

    data = load_and_validate()
    counts = {"users":len(data["users"]), "sections":len(data["sections"]),
              "subjects":len(data["subjects"]), "rooms":len(data["rooms"]),
              "faculty_subjects":len(data["faculty_subjects"]),
              "faculty_allocations":len(data["allocations"]), "timetable":len(data["timetable"])}
    if counts != {"users":33,"sections":2,"subjects":18,"rooms":4,
                  "faculty_subjects":18,"faculty_allocations":18,"timetable":62}:
        raise RuntimeError(f"V2 dataset counts differ from the validated dataset: {counts}")

    env = dotenv_values(ROOT / ".env")
    url = env.get("PRODUCTION_DATABASE_URL")
    if not url: raise SystemExit("PRODUCTION_DATABASE_URL missing from .env")
    sys.path.insert(0, str(ROOT))
    from backend.app.core.security import hash_password

    engine = create_engine(url, pool_pre_ping=True)
    try:
        with engine.connect() as conn:
            inspector = inspect(conn)
            tables = set(inspector.get_table_names(schema="public"))
            missing = EXPECTED_TABLES - tables
            if missing: raise RuntimeError(f"Missing expected tables: {sorted(missing)}")
            revision = conn.execute(text("SELECT version_num FROM public.alembic_version")).scalar_one_or_none()
            if revision != "a82c6e91d4f0":
                raise RuntimeError(f"Unexpected migration revision: {revision!r}")
            old = {t:conn.execute(text(f'SELECT COUNT(*) FROM public."{t}"')).scalar_one()
                   for t in DELETE_ORDER}

        print("\nCLASSWAP V2 DRY-RUN")
        print("Supabase database: postgres | role: classswap_app")
        print("Alembic revision:", revision, "(preserved)")
        print("\nExisting rows to clear:")
        for t, n in old.items(): print(f"  {t}: {n}")
        print("\nV2 rows to insert:")
        for t, n in counts.items(): print(f"  {t}: {n}")
        print("  admin_chain: 0 (no V2 source file)")
        print("\nCSV/reference/timetable validation: PASS")
        if not args.apply:
            print("\nDRY-RUN ONLY. No database rows changed.")
            print("After reviewing, run: python backend/scripts/seed_v2.py --apply --confirm-demo-replacement")
            return

        # Generate credentials in memory; never print passwords.
        credentials, hashes = [], {}
        for u in data["users"]:
            pw = temp_password()
            hashes[u["user_id"]] = hash_password(pw)
            credentials.append({"user_id":u["user_id"], "name":u["name"], "email":u["email"],
                                "temporary_password":pw, "must_change_password":"true"})

        # Save credentials before the database transaction so they cannot be
        # be lost if the database commits and the process stops immediately after.
        # Exclusive create mode prevents overwriting an earlier credentials file.
        cred_path = SEED_DIR / f"v2_initial_credentials_{datetime.now():%Y%m%d_%H%M%S}.csv"
        with cred_path.open("x", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(
                f,
                fieldnames=["user_id", "name", "email", "temporary_password", "must_change_password"],
            )
            writer.writeheader()
            writer.writerows(credentials)
            f.flush()

        try:
            with engine.begin() as conn:
                rev = conn.execute(text("SELECT version_num FROM public.alembic_version")).scalar_one_or_none()
                if rev != "a82c6e91d4f0": raise RuntimeError("Migration revision changed; aborting.")
                for t in DELETE_ORDER:
                    conn.execute(text(f'DELETE FROM public."{t}"'))

                section_ids, subject_ids, room_ids, user_ids = {}, {}, {}, {}
                for r in data["sections"]:
                    section_ids[r["section_id"]] = conn.execute(text("""
                        INSERT INTO public.sections(name,semester,strength) VALUES(:n,:s,:st) RETURNING id
                    """), {"n":r["section_name"],"s":int(r["semester"]),"st":int(r["strength"])}).scalar_one()
                for r in data["subjects"]:
                    subject_ids[r["subject_id"]] = conn.execute(text("""
                        INSERT INTO public.subjects(name,department,kind) VALUES(:n,:d,:k) RETURNING id
                    """), {"n":r["subject_name"],"d":DEPARTMENTS[r["department_id"]],"k":r["kind"]}).scalar_one()
                for r in data["rooms"]:
                    room_ids[r["room_id"]] = conn.execute(text("""
                        INSERT INTO public.rooms(name,type,capacity) VALUES(:n,:t,:c) RETURNING id
                    """), {"n":r["room_name"],"t":r["room_type"],"c":int(r["capacity"])}).scalar_one()
                for r in data["users"]:
                    sid = r["section_id"].strip()
                    user_ids[r["user_id"]] = conn.execute(text("""
                        INSERT INTO public.users
                        (name,email,password_hash,role,department,teaches,must_change_password,
                         token_version,totp_enabled,section_id)
                        VALUES(:n,:e,:ph,:role,:dept,:teaches,TRUE,0,FALSE,:sid) RETURNING id
                    """), {"n":r["name"],"e":r["email"].strip().lower(),"ph":hashes[r["user_id"]],
                           "role":r["role"],"dept":r["department"],"teaches":as_bool(r["teaches"]),
                           "sid":section_ids.get(sid) if sid else None}).scalar_one()
                for r in data["faculty_subjects"]:
                    conn.execute(text("INSERT INTO public.faculty_subjects(faculty_id,subject_id) VALUES(:f,:s)"),
                                 {"f":user_ids[r["faculty_user_id"]],"s":subject_ids[r["subject_id"]]})
                for r in data["allocations"]:
                    conn.execute(text("""
                        INSERT INTO public.faculty_allocations(faculty_id,subject_id,semester,section_id)
                        VALUES(:f,:s,:sem,:sec)
                    """), {"f":user_ids[r["faculty_user_id"]],"s":subject_ids[r["subject_id"]],
                           "sem":int(r["semester"]),"sec":section_ids[r["section_id"]]})
                for r in data["timetable"]:
                    conn.execute(text("""
                        INSERT INTO public.timetable(section_id,subject_id,faculty_id,room_id,day_of_week,period_no)
                        VALUES(:sec,:sub,:fac,:room,:day,:period)
                    """), {"sec":section_ids[r["section_id"]],"sub":subject_ids[r["subject_id"]],
                           "fac":user_ids[r["faculty_user_id"]],"room":room_ids[r["room_id"]],
                           "day":int(r["day_of_week"]),"period":int(r["period_no"])})

                expected = {"users":33,"sections":2,"subjects":18,"rooms":4,"faculty_subjects":18,
                            "faculty_allocations":18,"timetable":62,"absences":0,"substitutions":0,"admin_chain":0}
                for t, n in expected.items():
                    actual = conn.execute(text(f'SELECT COUNT(*) FROM public."{t}"')).scalar_one()
                    if actual != n: raise RuntimeError(f"Verification failed: {t} expected {n}, got {actual}")

        except Exception:
            # The transaction rolled back; remove only this run's credentials file.
            try:
                cred_path.unlink()
            except FileNotFoundError:
                pass
            raise

        print("\nV2 replacement committed and verified.")
        print("Temporary credentials file:", cred_path)
        print("Keep it private; do not commit or upload it.")
        print("Alembic revision preserved:", revision)
    finally:
        engine.dispose()

if __name__ == "__main__":
    main()
