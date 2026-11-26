from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.models.conversation import Conversation, Message
from app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    ConversationResponse,
    ConversationListResponse,
    MessageResponse,
)
from app.api.deps import get_current_user, verify_workspace_access
from app.core.rate_limiter import rate_limit
from app.rag.service import rag_service

router = APIRouter()


@router.post("", response_model=ChatResponse, summary="Send chat inquiry and receive grounded answer", dependencies=[Depends(rate_limit(limit=40))])
def send_chat_message(
    chat_in: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Core conversational RAG endpoint:
    1. Authenticates user via Bearer JWT
    2. Validates user workspace authorization (RBAC)
    3. Retrieves or initializes conversation thread
    4. Gathers conversation memory buffer for contextual query rewriting
    5. Retrieves candidate chunks using hybrid dense pgvector + sparse tsvector search
    6. Executes LangGraph workflow (relevance grading, retry loop, grounded synthesis)
    7. Validates source citations ([1], [2] matching retrieved chunks)
    8. Persists user query & assistant answer with latency telemetry
    9. Returns structured JSON with answer, citations, and rewritten query
    """
    verify_workspace_access(chat_in.workspace_id, current_user, db, required_role="viewer")

    # Retrieve or create conversation
    conv = None
    if chat_in.conversation_id:
        conv = (
            db.query(Conversation)
            .filter(
                Conversation.id == chat_in.conversation_id,
                Conversation.workspace_id == chat_in.workspace_id,
            )
            .first()
        )

    if not conv:
        clean_title = chat_in.query.strip().split("\n")[0][:40] or "New Chat"
        conv = Conversation(
            workspace_id=chat_in.workspace_id,
            user_id=current_user.id,
            title=clean_title,
        )
        db.add(conv)
        db.commit()
        db.refresh(conv)

    # Fetch recent message history (last 6 messages)
    recent_msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .limit(6)
        .all()
    )
    history = [
        {"role": "user" if m.sender == "user" else "assistant", "content": m.content}
        for m in recent_msgs
    ]

    # Execute LangGraph RAG pipeline
    rag_result = rag_service.answer_query(
        db=db,
        workspace_id=chat_in.workspace_id,
        query=chat_in.query,
        conversation_id=conv.id,
        history=history,
        use_hybrid=chat_in.use_hybrid_search,
        use_rerank=chat_in.use_reranking,
        document_ids=chat_in.document_ids,
        file_types=chat_in.file_types,
    )

    # Persist User message
    user_msg = Message(
        conversation_id=conv.id,
        sender="user",
        content=chat_in.query,
        sources_json=[],
    )
    db.add(user_msg)

    # Persist Assistant message with citations & latency
    assistant_msg = Message(
        conversation_id=conv.id,
        sender="assistant",
        content=rag_result["answer"],
        sources_json=rag_result["citations"],
        latency_ms=rag_result["latency_ms"],
    )
    db.add(assistant_msg)

    # Update conversation timestamp to float to top of history
    conv.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(assistant_msg)

    return {
        "conversation_id": conv.id,
        "message_id": assistant_msg.id,
        "answer": rag_result["answer"],
        "sources": rag_result["citations"],
        "latency_ms": rag_result["latency_ms"],
        "rewritten_query": rag_result.get("rewritten_query"),
        "confidence_score": rag_result.get("confidence_score"),
    }


@router.get("/conversations", response_model=ConversationListResponse, summary="List conversation threads")
def list_conversations(
    workspace_id: str = Query(..., description="Target workspace ID"),
    skip: int = Query(0, ge=0, description="Pagination offset"),
    limit: int = Query(30, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List paginated conversation threads within the workspace, sorted by most recently active."""
    verify_workspace_access(workspace_id, current_user, db, required_role="viewer")

    query = (
        db.query(Conversation)
        .filter(Conversation.workspace_id == workspace_id)
        .order_by(Conversation.updated_at.desc())
    )
    total = query.count()
    convs = query.offset(skip).limit(limit).all()

    return {"total": total, "conversations": convs}


@router.get("/conversations/{conversation_id}", response_model=ConversationResponse, summary="Get conversation messages")
def get_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve full chronological message history and citations for a conversation thread."""
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation thread not found.")

    verify_workspace_access(conv.workspace_id, current_user, db, required_role="viewer")
    return conv


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete conversation")
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a conversation thread and all its cascaded messages."""
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation thread not found.")

    verify_workspace_access(conv.workspace_id, current_user, db, required_role="member")
    db.delete(conv)
    db.commit()
    return None
