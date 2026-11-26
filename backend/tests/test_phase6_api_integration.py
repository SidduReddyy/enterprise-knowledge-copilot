import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.ingestion.pipeline import process_document_pipeline
from app.models.document import Document


def test_openapi_swagger_specification(client: TestClient):
    # Verify Swagger docs endpoint
    docs_res = client.get("/docs")
    assert docs_res.status_code == 200
    assert "swagger-ui" in docs_res.text.lower()

    # Verify OpenAPI JSON specification and tags
    openapi_res = client.get("/openapi.json")
    assert openapi_res.status_code == 200
    spec = openapi_res.json()
    assert spec["info"]["title"] == "Enterprise Knowledge Copilot"

    paths = spec["paths"]
    assert "/api/v1/health" in paths
    assert "/api/v1/auth/login" in paths
    assert "/api/v1/workspaces" in paths
    assert "/api/v1/documents/upload" in paths
    assert "/api/v1/chat" in paths
    assert "/api/v1/chat/conversations" in paths
    assert "/api/v1/dashboard/stats" in paths


def test_complete_conversational_chat_and_history_lifecycle(
    client: TestClient, db_session: Session
):
    # 1. Register & Login
    client.post(
        "/api/v1/auth/register",
        json={"email": "chat_tester@corp.com", "password": "Password123!"},
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "chat_tester@corp.com", "password": "Password123!"},
    ).json()
    headers = {"Authorization": f"Bearer {login_res['access_token']}"}

    # 2. Create Workspace
    ws_res = client.post(
        "/api/v1/workspaces",
        json={"name": "SLA & Security Vault", "description": "Phase 6 Chat Testing"},
        headers=headers,
    )
    assert ws_res.status_code == 201
    ws_id = ws_res.json()["id"]

    # 3. Upload & Ingest Knowledge Document
    content = (
        b"ENTERPRISE CLOUD DISASTER RECOVERY GUIDELINE.\n\n"
        b"Recovery Point Objective (RPO) is strictly configured to less than 5 minutes.\n\n"
        b"Automated failover must complete within 30 seconds across multi-region availability zones."
    )
    upload_res = client.post(
        "/api/v1/documents/upload",
        data={"workspace_id": ws_id},
        files={"file": ("dr_guidelines.txt", content, "text/plain")},
        headers=headers,
    )
    assert upload_res.status_code == 201
    doc_id = upload_res.json()["id"]

    # Process ingestion
    process_document_pipeline(doc_id, db_session)

    # 4. First Chat Inquiry (Initializes new conversation thread)
    chat_payload_1 = {
        "workspace_id": ws_id,
        "query": "What is the configured Recovery Point Objective RPO?",
        "use_hybrid_search": True,
        "use_reranking": True,
    }
    chat_res_1 = client.post("/api/v1/chat", json=chat_payload_1, headers=headers)
    assert chat_res_1.status_code == 200
    chat_data_1 = chat_res_1.json()

    # Validate all 8 requirements of Chat endpoint
    assert "conversation_id" in chat_data_1
    assert "message_id" in chat_data_1
    assert "answer" in chat_data_1
    assert "latency_ms" in chat_data_1
    assert len(chat_data_1["sources"]) > 0
    citation = chat_data_1["sources"][0]
    assert citation["filename"] == "dr_guidelines.txt"
    assert citation["page"] == 1
    assert "RPO" in citation["excerpt"] or "Recovery Point Objective" in citation["excerpt"]

    conv_id = chat_data_1["conversation_id"]

    # 5. Follow-Up Chat Inquiry in the same conversation
    chat_payload_2 = {
        "workspace_id": ws_id,
        "conversation_id": conv_id,
        "query": "And how fast must automated failover complete?",
        "use_hybrid_search": True,
        "use_reranking": True,
    }
    chat_res_2 = client.post("/api/v1/chat", json=chat_payload_2, headers=headers)
    assert chat_res_2.status_code == 200
    chat_data_2 = chat_res_2.json()
    assert chat_data_2["conversation_id"] == conv_id
    assert len(chat_data_2["sources"]) > 0

    # 6. Retrieve Paginated Conversations List
    list_convs_res = client.get(
        f"/api/v1/chat/conversations?workspace_id={ws_id}&skip=0&limit=10",
        headers=headers,
    )
    assert list_convs_res.status_code == 200
    conv_list_data = list_convs_res.json()
    assert conv_list_data["total"] >= 1
    assert any(c["id"] == conv_id for c in conv_list_data["conversations"])

    # 7. Retrieve Full Conversation Messages Thread
    thread_res = client.get(f"/api/v1/chat/conversations/{conv_id}", headers=headers)
    assert thread_res.status_code == 200
    thread_data = thread_res.json()
    assert thread_data["id"] == conv_id
    # Must have 4 messages: User 1, Assistant 1, User 2, Assistant 2
    assert len(thread_data["messages"]) == 4
    assert thread_data["messages"][0]["sender"] == "user"
    assert thread_data["messages"][1]["sender"] == "assistant"
    assert thread_data["messages"][2]["sender"] == "user"
    assert thread_data["messages"][3]["sender"] == "assistant"
    assert len(thread_data["messages"][1]["sources_json"]) > 0

    # 8. Check Dashboard Telemetry
    dash_res = client.get(f"/api/v1/dashboard/stats?workspace_id={ws_id}", headers=headers)
    assert dash_res.status_code == 200
    stats = dash_res.json()
    assert stats["total_documents"] >= 1
    assert stats["processed_documents"] >= 1
    assert stats["total_chunks"] >= 1
    assert stats["total_conversations"] >= 1

    # 9. Delete Conversation Thread
    del_res = client.delete(f"/api/v1/chat/conversations/{conv_id}", headers=headers)
    assert del_res.status_code == 204

    # Verify conversation is gone
    check_deleted = client.get(f"/api/v1/chat/conversations/{conv_id}", headers=headers)
    assert check_deleted.status_code == 404
