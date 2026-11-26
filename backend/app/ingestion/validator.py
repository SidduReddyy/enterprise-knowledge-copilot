import os
import hashlib
from typing import Optional, Set
from fastapi import UploadFile, HTTPException, status
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models.document import Document

ALLOWED_EXTENSIONS: Set[str] = {"pdf", "docx", "doc", "txt", "md"}

MAGIC_SIGNATURES = {
    "pdf": b"%PDF",
    "docx": b"PK\x03\x04",
    "doc": b"\xd0\xcf\x11\xe0",
}


class FileValidationError(Exception):
    """Raised when file upload fails validation checks."""
    pass


def compute_file_sha256(content: bytes) -> str:
    """Calculate SHA256 cryptographic hash of file content."""
    return hashlib.sha256(content).hexdigest()


def validate_file_metadata(
    filename: str,
    file_bytes: bytes,
    workspace_id: str,
    db: Optional[Session] = None,
    allow_duplicate: bool = False,
) -> str:
    """
    Validates uploaded file against:
    - Empty file check (0 bytes)
    - File size limit (max 25MB)
    - Allowed file extension
    - File header magic bytes (corrupted / renamed file detection)
    - Duplicate detection within the same workspace
    """
    # 1. Empty file check
    file_size = len(file_bytes)
    if file_size == 0:
        raise FileValidationError("File is empty (0 bytes).")

    # 2. Maximum size check
    max_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    if file_size > max_bytes:
        raise FileValidationError(
            f"File exceeds maximum allowed size of {settings.MAX_FILE_SIZE_MB}MB ({file_size / (1024*1024):.1f}MB uploaded)."
        )

    # 3. Extension check
    ext = filename.split(".")[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise FileValidationError(
            f"Unsupported file format '{ext}'. Allowed extensions: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
        )

    # 4. Binary signature verification for PDF and DOCX
    if ext in MAGIC_SIGNATURES:
        expected_sig = MAGIC_SIGNATURES[ext]
        if not file_bytes.startswith(expected_sig):
            raise FileValidationError(
                f"File appears to be corrupted or disguised: signature does not match '{ext.upper()}' format."
            )

    # 5. Duplicate check within workspace (same filename & size)
    if db and not allow_duplicate:
        existing_doc = (
            db.query(Document)
            .filter(
                Document.workspace_id == workspace_id,
                Document.filename == filename,
                Document.file_size == file_size,
            )
            .first()
        )
        if existing_doc and existing_doc.status != "FAILED":
            raise FileValidationError(
                f"A document with filename '{filename}' ({file_size} bytes) already exists in this workspace."
            )

    return ext
