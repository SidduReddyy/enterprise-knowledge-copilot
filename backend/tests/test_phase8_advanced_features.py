import os
import uuid
import pytest
from fastapi import HTTPException
from app.core.database import SessionLocal
from app.core.rate_limiter import SlidingWindowRateLimiter
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember
from app.models.document import Document, DocumentChunk
from app.ingestion.validator import validate_file_metadata, FileValidationError
from app.retrieval.hybrid_search import hybrid_retriever
from app.retrieval.reranker import relevance_reranker
from app.rag.nodes import validate_citations_node, rewrite_query_node
from app.rag.state import RagState
from app.core.security import get_password_hash


@pytest.fixture
def db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def setup_workspace_with_docs(db_session):
    # Create test user and workspace
    user_id = str(uuid.uuid4())
    user = User(
        id=user_id,
        email=f"phase8_{user_id[:8]}@enterprise.ai",
        hashed_password=get_password_hash("Secret123!"),
        full_name="Phase 8 Architect",
        role="admin",
        is_active=True,
    )
    db_session.add(user)

    ws_id = str(uuid.uuid4())
    workspace = Workspace(
        id=ws_id,
        name=f"Phase 8 Workspace {ws_id[:8]}",
        slug=f"p8-ws-{ws_id[:8]}",
        owner_id=user_id,
    )
    db_session.add(workspace)

    member = WorkspaceMember(
        workspace_id=ws_id,
        user_id=user_id,
        role="admin",
    )
    db_session.add(member)
    db_session.commit()

    # Doc 1: Incident Playbook (PDF)
    doc1_id = str(uuid.uuid4())
    doc1 = Document(
        id=doc1_id,
        workspace_id=ws_id,
        user_id=user_id,
        filename="incident_playbook.pdf",
        file_type="pdf",
        file_size=5000,
        storage_path=f"/tmp/{doc1_id}.pdf",
        status="COMPLETED",
        chunk_count=2,
    )
    db_session.add(doc1)

    chunk1_1 = DocumentChunk(
        document_id=doc1_id,
        workspace_id=ws_id,
        chunk_index=0,
        content="SEV-1 response time requirement is 5 minutes for on-call engineers. MTTR target is 30 minutes.",
        embedding=[0.1] * 1536,
        metadata_json={"page": 1},
    )
    chunk1_2 = DocumentChunk(
        document_id=doc1_id,
        workspace_id=ws_id,
        chunk_index=1,
        content="SEV-2 response time requirement is 15 minutes with MTTR under 2 hours.",
        embedding=[0.2] * 1536,
        metadata_json={"page": 2},
    )
    db_session.add_all([chunk1_1, chunk1_2])

    # Doc 2: Cloud Guidelines (TXT)
    doc2_id = str(uuid.uuid4())
    doc2 = Document(
        id=doc2_id,
        workspace_id=ws_id,
        user_id=user_id,
        filename="cloud_guidelines.txt",
        file_type="txt",
        file_size=3000,
        storage_path=f"/tmp/{doc2_id}.txt",
        status="COMPLETED",
        chunk_count=1,
    )
    db_session.add(doc2)

    chunk2_1 = DocumentChunk(
        document_id=doc2_id,
        workspace_id=ws_id,
        chunk_index=0,
        content="PostgreSQL pgvector storage must use HNSW or IVFFlat indexing for high-performance approximate nearest neighbor retrieval.",
        embedding=[0.3] * 1536,
        metadata_json={"page": 1},
    )
    db_session.add(chunk2_1)
    db_session.commit()

    return {
        "user": user,
        "workspace": workspace,
        "doc1": doc1,
        "doc2": doc2,
    }


def test_document_and_file_type_filtering(db_session, setup_workspace_with_docs):
    """Verify that retrieval strictly respects document_ids and file_types filters."""
    ws = setup_workspace_with_docs["workspace"]
    doc1 = setup_workspace_with_docs["doc1"]
    doc2 = setup_workspace_with_docs["doc2"]

    # 1. Unfiltered query retrieves candidates from any doc in workspace
    all_results = hybrid_retriever.retrieve(
        db=db_session,
        workspace_id=ws.id,
        query="response time",
        top_k=5,
        use_hybrid=True,
    )
    assert len(all_results) > 0

    # 2. Filter strictly by doc1 (incident_playbook.pdf)
    doc1_results = hybrid_retriever.retrieve(
        db=db_session,
        workspace_id=ws.id,
        query="response time",
        top_k=5,
        document_ids=[doc1.id],
    )
    assert len(doc1_results) > 0
    for r in doc1_results:
        assert r["document_id"] == doc1.id
        assert r["filename"] == "incident_playbook.pdf"

    # 3. Filter strictly by doc2 (cloud_guidelines.txt)
    doc2_results = hybrid_retriever.retrieve(
        db=db_session,
        workspace_id=ws.id,
        query="PostgreSQL pgvector",
        top_k=5,
        document_ids=[doc2.id],
    )
    assert len(doc2_results) > 0
    for r in doc2_results:
        assert r["document_id"] == doc2.id
        assert r["filename"] == "cloud_guidelines.txt"

    # 4. Filter by file_type = 'txt'
    txt_results = hybrid_retriever.retrieve(
        db=db_session,
        workspace_id=ws.id,
        query="PostgreSQL response",
        top_k=5,
        file_types=["txt"],
    )
    for r in txt_results:
        assert r["document_id"] == doc2.id


def test_improved_relevance_reranker():
    """Verify multi-factor reranking: exact phrase boost, token density, and heading boosts."""
    query = "SEV-1 response time requirement"
    candidates = [
        {
            "chunk_id": "c1",
            "content": "General cloud infrastructure notes. Routine maintenance is scheduled every Sunday night.",
            "score": 0.45,
            "filename": "infra.txt",
        },
        {
            "chunk_id": "c2",
            "content": "# Severity Classifications\nSEV-1 response time requirement is strictly 5 minutes for all engineers.",
            "score": 0.40,
            "filename": "incident_playbook.pdf",
        },
    ]

    reranked = relevance_reranker.rerank(query=query, candidates=candidates, top_n=2)
    assert len(reranked) == 2
    # c2 must rank highest because it contains exact phrase + heading + high token density
    assert reranked[0]["chunk_id"] == "c2"
    assert reranked[0]["rerank_score"] > reranked[1]["rerank_score"]
    assert "rerank_breakdown" in reranked[0]
    assert reranked[0]["rerank_breakdown"]["exact_bonus"] > 0


def test_citation_validation_and_phantom_pruning():
    """Verify that validate_citations_node prunes out-of-bounds citations and strips phantom tags."""
    state: RagState = {
        "workspace_id": "ws-1",
        "query": "What is SEV-1 SLA?",
        "conversation_id": None,
        "history": [],
        "use_hybrid": True,
        "use_rerank": True,
        "document_ids": None,
        "file_types": None,
        "db": None,
        "retry_count": 0,
        "max_retries": 2,
        "rewrite_guidance": None,
        "rewritten_query": "",
        "retrieved_chunks": [],
        "reranked_chunks": [],
        "is_relevant": True,
        "relevance_reasoning": "Ok",
        "generation": "SEV-1 requirement is 5 minutes [1]. Random hallucinated fact [99].",
        "citations": [
            {
                "document_id": "doc-1",
                "filename": "playbook.pdf",
                "chunk_index": 0,
                "page": 1,
                "excerpt": "SEV-1 is 5 min",
                "score": 0.9,
            }
        ],
        "validated_citations": [],
        "confidence_score": 0.9,
        "error": None,
    }

    result = validate_citations_node(state)
    assert len(result["validated_citations"]) == 1
    assert result["validated_citations"][0]["document_id"] == "doc-1"
    # Phantom citation [99] must be stripped from the generation text
    assert "[99]" not in result["generation"]
    assert "[1]" in result["generation"]


def test_sliding_window_rate_limiter():
    """Verify that SlidingWindowRateLimiter limits requests and returns Retry-After."""
    limiter = SlidingWindowRateLimiter(default_limit=3, window_seconds=60)
    client_ip = "192.168.1.100"

    # First 3 requests must be allowed
    assert limiter.is_allowed(client_ip, limit=3)[0] is True
    assert limiter.is_allowed(client_ip, limit=3)[0] is True
    assert limiter.is_allowed(client_ip, limit=3)[0] is True

    # 4th request must be rejected
    allowed, retry_after = limiter.is_allowed(client_ip, limit=3)
    assert allowed is False
    assert retry_after > 0


def test_upload_size_limit_rejection(db_session, setup_workspace_with_docs):
    """Verify that uploading files > 25MB is strictly rejected by the validator."""
    ws = setup_workspace_with_docs["workspace"]
    # 26 MB dummy file bytes
    oversized_bytes = b"0" * (26 * 1024 * 1024)

    with pytest.raises(FileValidationError) as exc_info:
        validate_file_metadata(
            filename="large_dataset.pdf",
            file_bytes=oversized_bytes,
            workspace_id=ws.id,
            db=db_session,
        )
    assert "exceeds maximum allowed size" in str(exc_info.value)


def test_admin_dashboard_telemetry_endpoint(client, setup_workspace_with_docs):
    """Verify admin dashboard telemetry endpoint gives system-wide statistics."""
    from app.core.security import create_access_token
    admin_user = setup_workspace_with_docs["user"]
    token = create_access_token(subject=admin_user.id)

    response = client.get(
        "/api/v1/dashboard/admin",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()

    assert "total_users" in data
    assert "total_workspaces" in data
    assert "total_documents" in data
    assert "total_chunks" in data
    assert "formatted_storage" in data
    assert "documents_by_type" in data
    assert "system_status" in data
    assert data["total_documents"] >= 2
