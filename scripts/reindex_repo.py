"""Rebuild one repository's vector index in a standalone process.

Usage (from backend/):
  python ../scripts/reindex_repo.py <repo_id>
"""
import sys
import uuid

from app.db.session import SessionLocal
from app.services.rag.qa import reindex_documents


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: reindex_repo.py <repo_id>")
        return 2
    repo_id = uuid.UUID(sys.argv[1])
    db = SessionLocal()
    try:
        count = reindex_documents(db, repo_id)
        print(f"indexed_documents={count}")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
