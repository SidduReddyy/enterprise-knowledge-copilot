import os
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.config import settings
from app.models.user import User
from app.models.document import Document, DocumentChunk
from app.schemas.document import DocumentResponse, DocumentListResponse, DocumentChunkResponse
from app.api.deps import get_current_user, verify_workspace_access
from app.core.rate_limiter import rate_limit
from app.ingestion.validator import validate_file_metadata, FileValidationError
from app.ingestion.pipeline import process_document_pipeline

router = APIRouter()


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit(limit=25))])
async def upload_document(
    background_tasks: BackgroundTasks,
    workspace_id: str = Form(...),
    file: UploadFile = File(...),
    allow_duplicate: bool = Form(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Upload and validate a company document (PDF, DOCX, TXT) into a workspace.
    Validates file extension, magic signature, file size, empty file, and duplicate status.
    Saves file to secure storage and kicks off the background ingestion & embedding pipeline.
    """
    verify_workspace_access(workspace_id, current_user, db, required_role="member")

    file_bytes = await file.read()

    # Validate file
    try:
        ext = validate_file_metadata(
            filename=file.filename,
            file_bytes=file_bytes,
            workspace_id=workspace_id,
            db=db,
            allow_duplicate=allow_duplicate,
        )
    except FileValidationError as e:
        status_code = (
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE
            if "exceeds maximum allowed size" in str(e)
            else status.HTTP_400_BAD_REQUEST
        )
        raise HTTPException(
            status_code=status_code,
            detail=str(e),
        )

    # Persist file
    upload_dir = os.path.join(settings.UPLOAD_DIR, workspace_id)
    os.makedirs(upload_dir, exist_ok=True)
    unique_filename = f"{uuid.uuid4().hex}_{file.filename}"
    file_path = os.path.join(upload_dir, unique_filename)

    with open(file_path, "wb") as f:
        f.write(file_bytes)

    # Create database record
    doc = Document(
        workspace_id=workspace_id,
        user_id=current_user.id,
        filename=file.filename,
        file_type=ext,
        file_size=len(file_bytes),
        storage_path=file_path,
        status="PENDING",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # Execute processing pipeline
    def _run_pipeline(doc_id: str):
        from app.core.database import SessionLocal
        with SessionLocal() as session:
            process_document_pipeline(doc_id, session)

    background_tasks.add_task(_run_pipeline, doc.id)
    return doc


@router.get("", response_model=DocumentListResponse)
def list_documents(
    workspace_id: str,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List all uploaded documents in the specified workspace with processing status."""
    verify_workspace_access(workspace_id, current_user, db, required_role="viewer")

    query = db.query(Document).filter(Document.workspace_id == workspace_id)
    total = query.count()
    docs = query.order_by(Document.created_at.desc()).offset(skip).limit(limit).all()

    return {"total": total, "documents": docs}


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get single document metadata and processing status."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    verify_workspace_access(doc.workspace_id, current_user, db, required_role="viewer")
    return doc


@router.get("/{document_id}/chunks", response_model=List[DocumentChunkResponse])
def get_document_chunks(
    document_id: str,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Inspect text chunks and metadata extracted from a document."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    verify_workspace_access(doc.workspace_id, current_user, db, required_role="viewer")
    chunks = (
        db.query(DocumentChunk)
        .filter(DocumentChunk.document_id == document_id)
        .order_by(DocumentChunk.chunk_index.asc())
        .limit(limit)
        .all()
    )
    return chunks


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a document, stored physical file, and cascaded vector chunks."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    verify_workspace_access(doc.workspace_id, current_user, db, required_role="member")

    if os.path.exists(doc.storage_path):
        try:
            os.remove(doc.storage_path)
        except Exception:
            pass

    db.delete(doc)
    db.commit()
    return None


@router.post("/{document_id}/reprocess", response_model=DocumentResponse)
def reprocess_document(
    document_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Trigger re-extraction, re-chunking, and re-embedding of an existing document."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    verify_workspace_access(doc.workspace_id, current_user, db, required_role="member")

    doc.status = "PENDING"
    db.commit()

    def _run_pipeline(doc_id: str):
        from app.core.database import SessionLocal
        with SessionLocal() as session:
            process_document_pipeline(doc_id, session)

    background_tasks.add_task(_run_pipeline, doc.id)
    return doc
