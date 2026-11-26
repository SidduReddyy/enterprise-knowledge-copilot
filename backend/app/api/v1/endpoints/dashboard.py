from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.core.config import settings
from app.models.user import User
from app.models.workspace import Workspace
from app.models.document import Document, DocumentChunk
from app.models.conversation import Conversation
from app.schemas.dashboard import DashboardStatsResponse, AdminDashboardStatsResponse
from app.api.deps import get_current_user, get_current_active_admin, verify_workspace_access

router = APIRouter()


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    workspace_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns enterprise dashboard telemetry:
    - Total uploaded documents
    - Processed, Failed, and Pending documents
    - Total embedded chunks
    - Total chat conversations
    - Recent documents & conversations
    """
    verify_workspace_access(workspace_id, current_user, db, required_role="viewer")

    doc_query = db.query(Document).filter(Document.workspace_id == workspace_id)
    total_docs = doc_query.count()
    processed_docs = doc_query.filter(Document.status == "COMPLETED").count()
    failed_docs = doc_query.filter(Document.status == "FAILED").count()

    total_chunks = (
        db.query(DocumentChunk)
        .filter(DocumentChunk.workspace_id == workspace_id)
        .count()
    )

    conv_query = db.query(Conversation).filter(Conversation.workspace_id == workspace_id)
    total_convs = conv_query.count()

    recent_docs = doc_query.order_by(Document.created_at.desc()).limit(5).all()
    recent_convs = conv_query.order_by(Conversation.updated_at.desc()).limit(5).all()

    return {
        "total_documents": total_docs,
        "processed_documents": processed_docs,
        "failed_documents": failed_docs,
        "total_chunks": total_chunks,
        "total_conversations": total_convs,
        "recent_documents": recent_docs,
        "recent_conversations": recent_convs,
    }


@router.get("/admin", response_model=AdminDashboardStatsResponse)
def get_admin_dashboard_stats(
    db: Session = Depends(get_db),
    admin_user: User = Depends(get_current_active_admin),
):
    """
    Admin-only global infrastructure and ingestion telemetry:
    - User accounts & active tenant workspaces
    - Cross-workspace document processing health & failure ratios
    - Total chunks embedded in pgvector
    - Storage breakdown by file type and total disk usage
    """
    total_users = db.query(User).count()
    active_users = db.query(User).filter(User.is_active == True).count()
    total_workspaces = db.query(Workspace).count()

    doc_query = db.query(Document)
    total_docs = doc_query.count()
    processed_docs = doc_query.filter(Document.status == "COMPLETED").count()
    failed_docs = doc_query.filter(Document.status == "FAILED").count()

    total_chunks = db.query(DocumentChunk).count()
    total_bytes = db.query(func.coalesce(func.sum(Document.file_size), 0)).scalar() or 0

    if total_bytes < 1024:
        formatted_storage = f"{total_bytes} B"
    elif total_bytes < 1024 * 1024:
        formatted_storage = f"{total_bytes / 1024:.1f} KB"
    else:
        formatted_storage = f"{total_bytes / (1024 * 1024):.2f} MB"

    # Group documents by file type
    type_counts = (
        db.query(Document.file_type, func.count(Document.id))
        .group_by(Document.file_type)
        .all()
    )
    docs_by_type = {ftype: count for ftype, count in type_counts}

    avg_chunks = round(total_chunks / max(total_docs, 1), 1)

    return {
        "total_users": total_users,
        "active_users": active_users,
        "total_workspaces": total_workspaces,
        "total_documents": total_docs,
        "processed_documents": processed_docs,
        "failed_documents": failed_docs,
        "total_chunks": total_chunks,
        "total_storage_bytes": total_bytes,
        "formatted_storage": formatted_storage,
        "documents_by_type": docs_by_type,
        "average_chunks_per_document": avg_chunks,
        "system_status": {
            "database_dialect": db.bind.dialect.name,
            "embedding_model": settings.OPENAI_EMBEDDING_MODEL,
            "embedding_dimension": settings.EMBEDDING_DIMENSION,
            "llm_model": settings.OPENAI_MODEL_NAME,
            "hybrid_alpha": settings.HYBRID_ALPHA,
            "rerank_top_k": settings.RERANK_TOP_K,
        },
    }
