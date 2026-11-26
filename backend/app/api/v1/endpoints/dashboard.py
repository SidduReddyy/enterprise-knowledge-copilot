from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.models.document import Document, DocumentChunk
from app.models.conversation import Conversation
from app.schemas.dashboard import DashboardStatsResponse
from app.api.deps import get_current_user, verify_workspace_access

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
