
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app.core.audit import AuditChainError, verify_audit_chain  # noqa: E402
from backend.app.database import SessionLocal  # noqa: E402


def main() -> int:
    with SessionLocal() as session:
        try:
            verify_audit_chain(session)
        except AuditChainError as error:
            print(str(error), file=sys.stderr)
            return 1

    print("Audit chain verified.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
