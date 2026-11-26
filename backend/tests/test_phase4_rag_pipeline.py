import pytest
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.workspace import Workspace
from app.models.document import Document, DocumentChunk
from app.ingestion.embeddings import embedding_service
from app.retrieval.hybrid_search import hybrid_retriever
from app.retrieval.reranker import relevance_reranker
from app.rag.prompts import rag_prompt, rewrite_prompt
from app.rag.nodes import build_rag_context
from app.rag.service import rag_service


def test_query_embedding_generation():
    query = "What is the mandatory encryption standard for data in transit?"
    emb = embedding_service.get_query_embedding(query)
    assert len(emb) == 1536
    norm = sum(x * x for x in emb)
    assert pytest.approx(norm, 0.01) == 1.0


def test_langchain_prompt_templates():
    messages = rag_prompt.format_messages(
        context="[1] (Source: sec.txt, Page 2):\nAll data in transit must use TLS 1.3.",
        query="What TLS version is required?",
    )
    assert len(messages) == 2
    # Verify strict grounding instruction
    assert "STRICT GROUNDING" in messages[0].content
    assert "INLINE CITATIONS" in messages[0].content
    assert "INSUFFICIENT EVIDENCE REFUSAL" in messages[0].content
    # Verify user message payload
    assert "TLS 1.3" in messages[1].content
    assert "What TLS version is required?" in messages[1].content


def test_context_construction_and_citations():
    mock_chunks = [
        {
            "document_id": "doc-101",
            "filename": "security_policy.pdf",
            "chunk_index": 3,
            "page": 2,
            "content": "Data at rest must be encrypted using AES-256-GCM cipher suites.",
            "rerank_score": 0.945,
        },
        {
            "document_id": "doc-102",
            "filename": "cloud_guide.docx",
            "chunk_index": 1,
            "page": 5,
            "content": "All database connections use TLS 1.3 with mutually authenticated certificates.",
            "rerank_score": 0.812,
        },
    ]

    context_str, citations = build_rag_context(mock_chunks)

    # Check indexed format
    assert "[1] (Source: security_policy.pdf, Page 2):" in context_str
    assert "[2] (Source: cloud_guide.docx, Page 5):" in context_str

    # Check structured citations
    assert len(citations) == 2
    assert citations[0]["filename"] == "security_policy.pdf"
    assert citations[0]["page"] == 2
    assert citations[0]["document_id"] == "doc-101"
    assert citations[0]["score"] == 0.945
    assert "AES-256-GCM" in citations[0]["excerpt"]


def test_rag_end_to_end_grounded_answer(db_session: Session):
    # Setup test workspace
    user = User(email="rag_engineer@enterprise.ai", hashed_password="pw", is_active=True)
    db_session.add(user)
    db_session.commit()

    ws = Workspace(name="Cyber Security", slug="cyber-sec", owner_id=user.id)
    db_session.add(ws)
    db_session.commit()

    # Ingest document chunk
    doc = Document(
        workspace_id=ws.id,
        filename="incident_response_playbook.pdf",
        file_type="pdf",
        file_size=1024,
        storage_path="/tmp/playbook.pdf",
        status="COMPLETED",
    )
    db_session.add(doc)
    db_session.commit()

    chunk_content = (
        "Severity 1 (Critical Data Breach / Ransomware): Incident Commander must be mobilized within 15 minutes. "
        "Regulatory bodies and impacted enterprise customers must be notified within 4 hours."
    )
    chunk = DocumentChunk(
        document_id=doc.id,
        workspace_id=ws.id,
        chunk_index=0,
        content=chunk_content,
        metadata_json={"page": 3},
        embedding=embedding_service.get_query_embedding(chunk_content),
    )
    db_session.add(chunk)
    db_session.commit()

    # Query with supported question
    result = rag_service.answer_query(
        db=db_session,
        workspace_id=ws.id,
        query="What is the Incident Commander mobilization SLA for Severity 1?",
    )

    assert "answer" in result
    assert result["latency_ms"] >= 0
    assert len(result["citations"]) > 0
    assert result["citations"][0]["filename"] == "incident_response_playbook.pdf"
    assert result["citations"][0]["page"] == 3


def test_rag_unsupported_question_refusal(db_session: Session):
    # Setup workspace with irrelevant document
    user = User(email="refusal_test@enterprise.ai", hashed_password="pw", is_active=True)
    db_session.add(user)
    db_session.commit()

    ws = Workspace(name="Travel Policies", slug="travel-ws", owner_id=user.id)
    db_session.add(ws)
    db_session.commit()

    doc = Document(
        workspace_id=ws.id,
        filename="travel_expense.txt",
        file_type="txt",
        file_size=200,
        storage_path="/tmp/travel.txt",
        status="COMPLETED",
    )
    db_session.add(doc)
    db_session.commit()

    chunk_content = "Employees may expense business meal receipts up to $75 per day during travel."
    chunk = DocumentChunk(
        document_id=doc.id,
        workspace_id=ws.id,
        chunk_index=0,
        content=chunk_content,
        metadata_json={"page": 1},
        embedding=embedding_service.get_query_embedding(chunk_content),
    )
    db_session.add(chunk)
    db_session.commit()

    # Query with completely unsupported question that has zero evidence
    result = rag_service.answer_query(
        db=db_session,
        workspace_id=ws.id,
        query="What are the quantum cryptographic key rotation intervals in aerospace systems?",
    )

    # Must cleanly return the no-answer refusal
    assert "could not find relevant information in the uploaded enterprise documents" in result["answer"].lower()
    assert len(result["citations"]) == 0
    assert result["confidence_score"] == 0.0
