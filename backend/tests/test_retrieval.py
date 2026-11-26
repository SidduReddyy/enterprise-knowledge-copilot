import pytest
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.workspace import Workspace
from app.models.document import Document, DocumentChunk
from app.retrieval.hybrid_search import hybrid_retriever
from app.retrieval.reranker import relevance_reranker
from app.ingestion.embeddings import embedding_service


def test_hybrid_search_and_workspace_isolation(db_session: Session):
    # Setup test user & 2 workspaces
    user = User(email="test_retrieval@corp.ai", hashed_password="pw", is_active=True)
    db_session.add(user)
    db_session.commit()

    ws_a = Workspace(name="Finance Workspace", slug="finance-ws", owner_id=user.id)
    ws_b = Workspace(name="Legal Workspace", slug="legal-ws", owner_id=user.id)
    db_session.add_all([ws_a, ws_b])
    db_session.commit()

    # Add document & chunk in Workspace A
    doc_a = Document(
        workspace_id=ws_a.id,
        user_id=user.id,
        filename="financial_q3.txt",
        file_type="txt",
        file_size=100,
        storage_path="/tmp/fake.txt",
        status="COMPLETED",
    )
    db_session.add(doc_a)
    db_session.commit()

    chunk_text = "In Q3, enterprise revenue increased by 28% year-over-year reaching $45 million."
    emb = embedding_service.get_query_embedding(chunk_text)
    chunk_a = DocumentChunk(
        document_id=doc_a.id,
        workspace_id=ws_a.id,
        chunk_index=0,
        content=chunk_text,
        metadata_json={"page": 1},
        embedding=emb,
    )
    db_session.add(chunk_a)
    db_session.commit()

    # Query Workspace A
    results_a = hybrid_retriever.retrieve(
        db=db_session,
        workspace_id=ws_a.id,
        query="What was the revenue increase in Q3?",
        top_k=3,
    )
    assert len(results_a) > 0
    assert "revenue increased by 28%" in results_a[0]["content"]

    # Security Check: Querying Workspace B MUST return empty (Tenant Isolation)
    results_b = hybrid_retriever.retrieve(
        db=db_session,
        workspace_id=ws_b.id,
        query="What was the revenue increase in Q3?",
        top_k=3,
    )
    assert len(results_b) == 0


def test_reranker_ordering():
    query = "AES-256 encryption standards"
    candidates = [
        {"content": "General corporate travel policy and reimbursement guidelines.", "score": 0.4},
        {"content": "Mandatory storage volume security: Data at rest must use AES-256 encryption.", "score": 0.6},
    ]

    reranked = relevance_reranker.rerank(query, candidates, top_n=2)
    assert len(reranked) == 2
    assert "AES-256" in reranked[0]["content"]
    assert reranked[0]["rerank_score"] > reranked[1]["rerank_score"]
