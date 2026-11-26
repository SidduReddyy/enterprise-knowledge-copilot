import pytest
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.workspace import Workspace
from app.models.document import Document, DocumentChunk
from app.rag.service import rag_service
from app.ingestion.embeddings import embedding_service


def test_rag_pipeline_with_grounded_citations(db_session: Session):
    user = User(email="rag_test@enterprise.ai", hashed_password="pw", is_active=True)
    db_session.add(user)
    db_session.commit()

    ws = Workspace(name="Policy Workspace", slug="policy-ws", owner_id=user.id)
    db_session.add(ws)
    db_session.commit()

    doc = Document(
        workspace_id=ws.id,
        filename="security_sla.txt",
        file_type="txt",
        file_size=500,
        storage_path="/tmp/policy.txt",
        status="COMPLETED",
    )
    db_session.add(doc)
    db_session.commit()

    content = "Severity 1 critical data breach requires Incident Commander mobilization within 15 minutes."
    chunk = DocumentChunk(
        document_id=doc.id,
        workspace_id=ws.id,
        chunk_index=0,
        content=content,
        metadata_json={"page": 4},
        embedding=embedding_service.get_query_embedding(content),
    )
    db_session.add(chunk)
    db_session.commit()

    # Run LangGraph RAG Service
    result = rag_service.answer_query(
        db=db_session,
        workspace_id=ws.id,
        query="What is the Incident Commander mobilization SLA for Severity 1?",
    )

    assert "answer" in result
    assert result["latency_ms"] >= 0
    assert len(result["citations"]) > 0
    citation = result["citations"][0]
    assert citation["filename"] == "security_sla.txt"
    assert citation["page"] == 4


def test_rag_hallucination_control_empty_workspace(db_session: Session):
    # Test that empty workspace triggers explicit refusal rather than hallucination
    user = User(email="empty_test@enterprise.ai", hashed_password="pw", is_active=True)
    db_session.add(user)
    db_session.commit()

    empty_ws = Workspace(name="Empty WS", slug="empty-ws", owner_id=user.id)
    db_session.add(empty_ws)
    db_session.commit()

    result = rag_service.answer_query(
        db=db_session,
        workspace_id=empty_ws.id,
        query="What are the encryption standards for data at rest?",
    )

    # Must provide clear refusal
    assert "could not find relevant information" in result["answer"].lower()
    assert len(result["citations"]) == 0
    assert result["confidence_score"] == 0.0
