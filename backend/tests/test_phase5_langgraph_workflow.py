import pytest
from sqlalchemy.orm import Session
from app.rag.state import RagState
from app.rag.nodes import (
    rewrite_query_node,
    grade_relevance_node,
    validate_citations_node,
    final_response_node,
    fallback_no_answer_node,
)
from app.rag.workflow import decide_conditional_route, rag_graph
from app.rag.service import rag_service
from app.models.user import User
from app.models.workspace import Workspace


def test_conversational_query_rewriting():
    # Initial inquiry
    state_turn1: RagState = {
        "workspace_id": "ws-test",
        "query": "What are the data encryption standards?",
        "conversation_id": None,
        "history": [],
        "use_hybrid": True,
        "use_rerank": True,
        "db": None,
        "retry_count": 0,
        "max_retries": 2,
        "rewrite_guidance": None,
        "rewritten_query": "",
        "retrieved_chunks": [],
        "reranked_chunks": [],
        "is_relevant": False,
        "relevance_reasoning": "",
        "generation": "",
        "citations": [],
        "validated_citations": [],
        "confidence_score": 0.0,
        "error": None,
    }
    res1 = rewrite_query_node(state_turn1)
    assert res1["rewritten_query"] == "What are the data encryption standards?"

    # Follow-up inquiry with history
    state_turn2: RagState = {
        **state_turn1,
        "query": "Which versions are deprecated?",
        "history": [
            {"role": "user", "content": "What are the data encryption standards?"},
            {"role": "assistant", "content": "All data in transit must use TLS 1.3 encryption."},
        ],
    }
    res2 = rewrite_query_node(state_turn2)
    assert len(res2["rewritten_query"]) > 0


def test_conditional_routing_and_retry_loop():
    # 1. Relevant chunks -> route directly to 'generate'
    state_pass: RagState = {
        "is_relevant": True,
        "retry_count": 0,
        "max_retries": 2,
    }
    assert decide_conditional_route(state_pass) == "generate"

    # 2. Irrelevant & retries remaining -> route to 'retry_rewrite'
    state_retry: RagState = {
        "is_relevant": False,
        "retry_count": 1,
        "max_retries": 2,
    }
    assert decide_conditional_route(state_retry) == "retry_rewrite"

    # 3. Irrelevant & max retries reached -> route to 'fallback_no_answer'
    state_exhausted: RagState = {
        "is_relevant": False,
        "retry_count": 2,
        "max_retries": 2,
    }
    assert decide_conditional_route(state_exhausted) == "fallback_no_answer"


def test_citation_validation_node():
    mock_citations = [
        {"document_id": "doc-1", "filename": "policy.pdf", "chunk_index": 0, "page": 1, "excerpt": "TLS 1.3 required."},
        {"document_id": "doc-2", "filename": "cloud.docx", "chunk_index": 1, "page": 4, "excerpt": "AES-256 at rest."},
    ]

    # Case A: Answer cites [1] validly, and has a hallucinated out-of-bounds citation [99]
    state_citations: RagState = {
        "generation": "All data in transit requires TLS 1.3 [1]. Hallucinated claim [99].",
        "citations": mock_citations,
    }

    validated = validate_citations_node(state_citations)
    valid_list = validated["validated_citations"]

    # Only valid cited index [1] must remain; hallucinated [99] must be filtered out
    assert len(valid_list) == 1
    assert valid_list[0]["filename"] == "policy.pdf"


def test_final_response_node():
    state: RagState = {
        "generation": "Strictly grounded response text [1].",
        "citations": [],
        "validated_citations": [{"filename": "verified_doc.pdf", "page": 2}],
    }
    final_payload = final_response_node(state)
    assert final_payload["generation"] == "Strictly grounded response text [1]."
    assert len(final_payload["citations"]) == 1
    assert final_payload["citations"][0]["filename"] == "verified_doc.pdf"


def test_workflow_retry_exhaustion_on_empty_workspace(db_session: Session):
    user = User(email="retry_test@corp.ai", hashed_password="pw", is_active=True)
    db_session.add(user)
    db_session.commit()

    empty_ws = Workspace(name="Empty Vault", slug="empty-vault", owner_id=user.id)
    db_session.add(empty_ws)
    db_session.commit()

    # Query with no documents in workspace; should execute retry loop and safely refuse
    result = rag_service.answer_query(
        db=db_session,
        workspace_id=empty_ws.id,
        query="What are the encryption standards for production databases?",
        max_retries=2,
    )

    assert "could not find relevant information" in result["answer"].lower()
    assert result["retry_count"] >= 2  # Proves retry loop was executed
    assert len(result["citations"]) == 0
    assert result["confidence_score"] == 0.0
