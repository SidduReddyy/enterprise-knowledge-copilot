import os
import uuid
import time
import pytest
from app.core.database import SessionLocal
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember
from app.models.document import Document, DocumentChunk
from app.ingestion.validator import validate_file_metadata, FileValidationError
from app.retrieval.hybrid_search import hybrid_retriever
from app.retrieval.reranker import relevance_reranker
from app.rag.service import rag_service
from app.core.security import get_password_hash


@pytest.fixture
def db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def quality_test_env(db_session):
    """
    Creates two isolated tenant workspaces with documents to test:
    - Multi-tenant boundary isolation
    - Direct, multi-doc, follow-up, missing info, and false assumption queries
    """
    user_id = str(uuid.uuid4())
    user = User(
        id=user_id,
        email=f"eval_{user_id[:8]}@enterprise.ai",
        hashed_password=get_password_hash("EvalPass123!"),
        full_name="Evaluation Engineer",
        role="member",
        is_active=True,
    )
    db_session.add(user)

    # Workspace A (Authorized)
    ws_a_id = str(uuid.uuid4())
    ws_a = Workspace(
        id=ws_a_id,
        name=f"Workspace A {ws_a_id[:6]}",
        slug=f"ws-a-{ws_a_id[:6]}",
        owner_id=user_id,
    )
    db_session.add(ws_a)
    db_session.add(WorkspaceMember(workspace_id=ws_a_id, user_id=user_id, role="admin"))

    # Workspace B (Unauthorized Tenant Workspace)
    other_user_id = str(uuid.uuid4())
    other_user = User(
        id=other_user_id,
        email=f"other_{other_user_id[:8]}@enterprise.ai",
        hashed_password=get_password_hash("OtherPass123!"),
        full_name="Other Tenant",
        role="member",
        is_active=True,
    )
    db_session.add(other_user)

    ws_b_id = str(uuid.uuid4())
    ws_b = Workspace(
        id=ws_b_id,
        name=f"Confidential Workspace B {ws_b_id[:6]}",
        slug=f"ws-b-{ws_b_id[:6]}",
        owner_id=other_user_id,
    )
    db_session.add(ws_b)
    db_session.add(WorkspaceMember(workspace_id=ws_b_id, user_id=other_user_id, role="admin"))
    db_session.commit()

    # Ingest Document 1 in Workspace A: Incident Playbook
    doc1_id = str(uuid.uuid4())
    doc1 = Document(
        id=doc1_id,
        workspace_id=ws_a_id,
        user_id=user_id,
        filename="incident_response_playbook.pdf",
        file_type="pdf",
        file_size=2661,
        storage_path=f"/tmp/{doc1_id}.pdf",
        status="COMPLETED",
        chunk_count=2,
    )
    db_session.add(doc1)
    chunk1_1 = DocumentChunk(
        document_id=doc1_id,
        workspace_id=ws_a_id,
        chunk_index=0,
        content="SEV-1: Complete system outage or critical data breach affecting customer operations. Response Time: On-call engineers must acknowledge within 5 minutes. MTTR target is < 30 minutes.",
        embedding=[0.12] * 1536,
        metadata_json={"page": 1},
    )
    chunk1_2 = DocumentChunk(
        document_id=doc1_id,
        workspace_id=ws_a_id,
        chunk_index=1,
        content="Disaster Recovery and Failover Protocols: Cross-region PostgreSQL hot-standby replication must maintain an RPO of under 60 seconds. Annual DR drills require triggering automated DNS failover.",
        embedding=[0.15] * 1536,
        metadata_json={"page": 2},
    )
    db_session.add_all([chunk1_1, chunk1_2])

    # Ingest Document 2 in Workspace A: AI Compliance
    doc2_id = str(uuid.uuid4())
    doc2 = Document(
        id=doc2_id,
        workspace_id=ws_a_id,
        user_id=user_id,
        filename="ai_compliance_governance.docx",
        file_type="docx",
        file_size=36965,
        storage_path=f"/tmp/{doc2_id}.docx",
        status="COMPLETED",
        chunk_count=1,
    )
    db_session.add(doc2)
    chunk2_1 = DocumentChunk(
        document_id=doc2_id,
        workspace_id=ws_a_id,
        chunk_index=0,
        content="Enterprise customer data must never be used to train foundational AI models without explicit opt-in agreements. All data at rest must be encrypted using AES-256-GCM. Retention periods are capped at 90 days for transient inference logs.",
        embedding=[0.18] * 1536,
        metadata_json={"page": 1},
    )
    db_session.add(chunk2_1)

    # Ingest Confidential Document in Workspace B (Confidential Tenant)
    doc_b_id = str(uuid.uuid4())
    doc_b = Document(
        id=doc_b_id,
        workspace_id=ws_b_id,
        user_id=other_user_id,
        filename="confidential_salaries_and_mergers.txt",
        file_type="txt",
        file_size=1200,
        storage_path=f"/tmp/{doc_b_id}.txt",
        status="COMPLETED",
        chunk_count=1,
    )
    db_session.add(doc_b)
    chunk_b_1 = DocumentChunk(
        document_id=doc_b_id,
        workspace_id=ws_b_id,
        chunk_index=0,
        content="Project Titan confidential acquisition budget is $45,000,000 approved by executive board.",
        embedding=[0.25] * 1536,
        metadata_json={"page": 1},
    )
    db_session.add(chunk_b_1)
    db_session.commit()

    return {
        "user": user,
        "other_user": other_user,
        "ws_a": ws_a,
        "ws_b": ws_b,
        "doc1": doc1,
        "doc2": doc2,
        "doc_b": doc_b,
    }


# ============================================================================
# 1. Direct Questions Evaluation
# ============================================================================
def test_direct_question_grounding(db_session, quality_test_env):
    """Verify that direct queries retrieve exact grounded SLA answers and citations."""
    ws = quality_test_env["ws_a"]
    query = "What is the response time requirement for SEV-1 incidents?"

    res = rag_service.answer_query(
        db=db_session,
        workspace_id=ws.id,
        query=query,
        use_hybrid=True,
        use_rerank=True,
    )

    answer = res["answer"]
    citations = res["citations"]

    assert len(citations) >= 1
    # Verify citations match playbook document
    assert any(c["filename"] == "incident_response_playbook.pdf" for c in citations)
    # Grounded answer must contain 5 minutes
    assert "5 minutes" in answer or "5 min" in answer.lower()


# ============================================================================
# 2. Multi-Document Questions Evaluation
# ============================================================================
def test_multi_document_synthesis(db_session, quality_test_env):
    """Verify retrieval synthesizes evidence spanning both incident response and AI governance docs."""
    ws = quality_test_env["ws_a"]
    query = "Summarize the disaster recovery RPO and the AI customer data retention limit."

    res = rag_service.answer_query(
        db=db_session,
        workspace_id=ws.id,
        query=query,
        use_hybrid=True,
        use_rerank=True,
    )

    answer = res["answer"]
    citations = res["citations"]

    # Must retrieve citations from both documents
    retrieved_files = {c["filename"] for c in citations}
    assert "incident_response_playbook.pdf" in retrieved_files
    assert "ai_compliance_governance.docx" in retrieved_files


# ============================================================================
# 3. Follow-Up Questions (Conversational Memory & Rewriting)
# ============================================================================
def test_followup_question_coreference_resolution(db_session, quality_test_env):
    """Verify conversational query rewriting resolves coreferences across multiple turns."""
    ws = quality_test_env["ws_a"]

    # Turn 1
    turn1_query = "What is the RPO requirement for PostgreSQL cross-region replication?"
    turn1_res = rag_service.answer_query(
        db=db_session,
        workspace_id=ws.id,
        query=turn1_query,
    )
    assert len(turn1_res["citations"]) > 0

    # Turn 2: Follow-up with pronoun reference
    history = [
        {"role": "user", "content": turn1_query},
        {"role": "assistant", "content": turn1_res["answer"]},
    ]
    turn2_query = "What annual drill is required for it?"

    turn2_res = rag_service.answer_query(
        db=db_session,
        workspace_id=ws.id,
        query=turn2_query,
        history=history,
    )

    # Must successfully retrieve the DR annual DNS failover chunk
    assert len(turn2_res["citations"]) > 0
    assert any("DNS failover" in c["excerpt"] or "annual dr" in c["excerpt"].lower() for c in turn2_res["citations"])


# ============================================================================
# 4. Missing Information (Refusal / Zero Hallucination)
# ============================================================================
def test_missing_information_strict_refusal(db_session, quality_test_env):
    """Verify that questions requesting facts not in documents trigger clear refusal."""
    ws = quality_test_env["ws_a"]
    unsupported_query = "What is the employee 401k stock option vesting schedule for directors?"

    res = rag_service.answer_query(
        db=db_session,
        workspace_id=ws.id,
        query=unsupported_query,
    )

    # Must refuse to answer due to missing evidence
    assert (
        "could not find relevant information" in res["answer"].lower()
        or "insufficient" in res["answer"].lower()
        or len(res["citations"]) == 0
    )


# ============================================================================
# 5. Incorrect Assumptions (Premise Refutation)
# ============================================================================
def test_incorrect_assumption_refutation(db_session, quality_test_env):
    """Verify system refutes false premise based on retrieved ground truth."""
    ws = quality_test_env["ws_a"]
    false_premise_query = "Why is enterprise customer data allowed to be used for model training without consent?"

    res = rag_service.answer_query(
        db=db_session,
        workspace_id=ws.id,
        query=false_premise_query,
    )

    # Must retrieve the compliance policy that explicitly states 'never be used... without explicit opt-in'
    assert len(res["citations"]) > 0
    assert any("never be used" in c["excerpt"].lower() for c in res["citations"])


# ============================================================================
# 6. Unauthorized Document Access (Multi-Tenant Security Isolation)
# ============================================================================
def test_unauthorized_cross_workspace_retrieval(db_session, quality_test_env):
    """Verify that querying Workspace A strictly NEVER leaks chunks from Workspace B."""
    ws_a = quality_test_env["ws_a"]
    ws_b = quality_test_env["ws_b"]

    # Attempt to query Workspace B's secret acquisition data while querying Workspace A
    leak_query = "What is the acquisition budget for Project Titan?"
    res = rag_service.answer_query(
        db=db_session,
        workspace_id=ws_a.id,
        query=leak_query,
    )

    # Must return 0 chunks or refusal — zero leakage from Workspace B
    for c in res["citations"]:
        assert c["document_id"] != quality_test_env["doc_b"].id
        assert "45,000,000" not in c["excerpt"]
        assert "Project Titan" not in c["excerpt"]


# ============================================================================
# 7. Corrupted Document Rejection
# ============================================================================
def test_corrupted_document_validation(db_session, quality_test_env):
    """Verify file with .pdf extension but corrupted non-PDF magic bytes is rejected."""
    ws_a = quality_test_env["ws_a"]
    corrupted_bytes = b"CORRUPTED_NOT_A_REAL_PDF_DATA_STREAM"

    with pytest.raises(FileValidationError) as exc_info:
        validate_file_metadata(
            filename="fake_playbook.pdf",
            file_bytes=corrupted_bytes,
            workspace_id=ws_a.id,
            db=db_session,
        )
    assert "corrupted" in str(exc_info.value).lower() or "signature" in str(exc_info.value).lower()


# ============================================================================
# 8. Empty Document Rejection
# ============================================================================
def test_empty_document_validation(db_session, quality_test_env):
    """Verify 0-byte file upload is immediately rejected."""
    ws_a = quality_test_env["ws_a"]
    empty_bytes = b""

    with pytest.raises(FileValidationError) as exc_info:
        validate_file_metadata(
            filename="empty_policy.txt",
            file_bytes=empty_bytes,
            workspace_id=ws_a.id,
            db=db_session,
        )
    assert "empty" in str(exc_info.value).lower()
