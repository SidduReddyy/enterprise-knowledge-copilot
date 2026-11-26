"""
Seed Sample Documents into Enterprise Knowledge Copilot
Ingests all files from sample_docs/ into the default workspace.
"""

import os
import sys
import uuid
import shutil
from pathlib import Path

# Add backend to sys.path
backend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.init_db import init_db
from app.models.user import User
from app.models.workspace import Workspace
from app.models.document import Document
from app.ingestion.pipeline import process_document_pipeline


def seed_documents():
    print("=" * 60)
    print("Seeding Sample Documents into Enterprise Knowledge Copilot")
    print("=" * 60)

    db = SessionLocal()
    try:
        # Initialize DB (creates tables & seeds admin user/default workspace)
        init_db(db)

        # Retrieve admin user and default workspace
        admin = db.query(User).filter(User.email == "admin@enterprise.ai").first()
        if not admin:
            print("[ERROR] Default admin user not found.")
            return

        workspace = db.query(Workspace).filter(Workspace.name == "General Knowledge").first()
        if not workspace:
            print("[ERROR] Default workspace not found.")
            return

        print(f"[OK] Workspace: '{workspace.name}' (ID: {workspace.id})")
        print(f"[OK] Admin User: '{admin.email}' (ID: {admin.id})")

        sample_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "sample_docs"))
        if not os.path.exists(sample_dir):
            print(f"[ERROR] Sample docs directory not found: {sample_dir}")
            return

        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        files = [f for f in os.listdir(sample_dir) if f.endswith(('.pdf', '.docx', '.txt', '.md'))]
        print(f"[INFO] Found {len(files)} sample documents to ingest:")

        for filename in files:
            src_path = os.path.join(sample_dir, filename)
            file_size = os.path.getsize(src_path)

            # Check if already ingested in workspace
            existing = db.query(Document).filter(
                Document.workspace_id == workspace.id,
                Document.filename == filename
            ).first()

            if existing and existing.status == "COMPLETED":
                print(f"    [SKIP] '{filename}' already ingested (Doc ID: {existing.id})")
                continue

            doc_id = str(uuid.uuid4())
            file_ext = os.path.splitext(filename)[1].lower().lstrip(".")
            # Save file to uploads directory
            dest_filename = f"{doc_id}_{filename}"
            dest_path = os.path.join(settings.UPLOAD_DIR, dest_filename)
            shutil.copy2(src_path, dest_path)

            doc = Document(
                id=doc_id,
                workspace_id=workspace.id,
                user_id=admin.id,
                filename=filename,
                file_type=file_ext,
                file_size=file_size,
                storage_path=dest_path,
                status="PENDING",
            )
            db.add(doc)
            db.commit()

            print(f"\n--> Ingesting '{filename}' ({file_size} bytes)...")
            try:
                processed_doc = process_document_pipeline(doc_id, db)
                print(f"    [COMPLETED] Doc ID: {processed_doc.id} | Status: {processed_doc.status} | Chunks: {len(processed_doc.chunks)}")
            except Exception as e:
                print(f"    [FAILED] {filename}: {e}")

        print("\n" + "=" * 60)
        print("Seeding completed successfully!")
        print("=" * 60)

    finally:
        db.close()


if __name__ == "__main__":
    seed_documents()
