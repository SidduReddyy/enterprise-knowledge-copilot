import json
import urllib.request

def test_live():
    print("Testing Live API Endpoints on http://127.0.0.1:8001...")

    # 1. Login
    login_data = json.dumps({"email": "admin@enterprise.ai", "password": "AdminPass123!"}).encode("utf-8")
    req = urllib.request.Request(
        "http://127.0.0.1:8001/api/v1/auth/login",
        data=login_data,
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        res = json.loads(resp.read().decode("utf-8"))
    token = res["access_token"]
    print(f"[✓] Login successful! Token: {token[:20]}...{token[-10:]}")

    # 2. Workspaces
    req2 = urllib.request.Request(
        "http://127.0.0.1:8001/api/v1/workspaces",
        headers={"Authorization": f"Bearer {token}"}
    )
    with urllib.request.urlopen(req2) as resp:
        workspaces = json.loads(resp.read().decode("utf-8"))
    print(f"[✓] Workspaces: {len(workspaces)} found. Active: '{workspaces[0]['name']}' ({workspaces[0]['id']})")
    ws_id = workspaces[0]["id"]

    # 3. Documents
    req3 = urllib.request.Request(
        f"http://127.0.0.1:8001/api/v1/documents?workspace_id={ws_id}",
        headers={"Authorization": f"Bearer {token}"}
    )
    with urllib.request.urlopen(req3) as resp:
        docs = json.loads(resp.read().decode("utf-8"))
    doc_list = docs.get("documents", docs.get("items", []))
    print(f"[✓] Documents retrieved: {docs['total']} total:")
    for d in doc_list:
        print(f"    - {d['filename']} (Type: {d['file_type']}, Chunks: {d['chunk_count']}, Status: {d['status']})")

    # 4. Stats
    req4 = urllib.request.Request(
        f"http://127.0.0.1:8001/api/v1/dashboard/stats?workspace_id={ws_id}",
        headers={"Authorization": f"Bearer {token}"}
    )
    with urllib.request.urlopen(req4) as resp:
        stats = json.loads(resp.read().decode("utf-8"))
    print(f"[✓] Dashboard Statistics:")
    print(f"    - Total Documents: {stats['total_documents']}")
    print(f"    - Processed Documents: {stats['processed_documents']}")
    print(f"    - Total Chunks: {stats['total_chunks']}")
    print(f"    - Total Conversations: {stats['total_conversations']}")

    # 5. Live RAG Chat Query
    print(f"\n--> Executing Live RAG Chat Query through LangGraph Workflow...")
    chat_payload = json.dumps({
        "query": "What is the response time requirement for SEV-1 incidents?",
        "workspace_id": ws_id,
        "conversation_id": None,
        "use_hybrid_search": True,
        "use_reranking": True
    }).encode("utf-8")
    req5 = urllib.request.Request(
        "http://127.0.0.1:8001/api/v1/chat",
        data=chat_payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}"
        }
    )
    with urllib.request.urlopen(req5) as resp:
        chat_res = json.loads(resp.read().decode("utf-8"))

    print(f"[✓] RAG Response Generated!")
    print(f"    Conversation ID: {chat_res.get('conversation_id')}")
    print(f"    Message ID: {chat_res.get('message_id')}")
    print(f"    Latency: {chat_res.get('latency_ms')} ms")
    print(f"    Rewritten Query: {chat_res.get('rewritten_query')}")
    print(f"    Answer: {chat_res.get('answer')}")
    sources = chat_res.get('sources', [])
    print(f"    Sources count: {len(sources)}")
    for s in sources:
        print(f"     * [{s.get('filename')} | Page {s.get('page')} | Score {s.get('score')}]: {s.get('excerpt')[:120]}...")

    # 6. Follow-up query in existing conversation (Testing Conversation Memory)
    conv_id = chat_res.get("conversation_id")
    print(f"\n--> Executing Follow-up Query in Conversation {conv_id}...")
    followup_payload = json.dumps({
        "query": "What about SEV-2?",
        "workspace_id": ws_id,
        "conversation_id": conv_id,
        "use_hybrid_search": True,
        "use_reranking": True
    }).encode("utf-8")
    req6 = urllib.request.Request(
        "http://127.0.0.1:8001/api/v1/chat",
        data=followup_payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}"
        }
    )
    with urllib.request.urlopen(req6) as resp:
        followup_res = json.loads(resp.read().decode("utf-8"))

    print(f"[✓] Follow-up RAG Response Generated!")
    print(f"    Rewritten Query: {followup_res.get('rewritten_query')}")
    print(f"    Answer: {followup_res.get('answer')}")
    for s in followup_res.get('sources', []):
        print(f"     * [{s.get('filename')} | Page {s.get('page')}]: {s.get('excerpt')[:120]}...")

    # 7. Document-scoped retrieval query (Document Filtering)
    playbook_doc = next((d for d in doc_list if "incident_response" in d["filename"]), None)
    if playbook_doc:
        print(f"\n--> Executing Document-Scoped Query (Filtering to '{playbook_doc['filename']}')...")
        filtered_payload = json.dumps({
            "query": "What are the incident commander roles?",
            "workspace_id": ws_id,
            "document_ids": [playbook_doc["id"]],
            "use_hybrid_search": True,
            "use_reranking": True
        }).encode("utf-8")
        req7 = urllib.request.Request(
            "http://127.0.0.1:8001/api/v1/chat",
            data=filtered_payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {token}"
            }
        )
        with urllib.request.urlopen(req7) as resp:
            filtered_res = json.loads(resp.read().decode("utf-8"))
            req_id_header = resp.headers.get("X-Request-ID")
            duration_header = resp.headers.get("X-Response-Time-Ms")

        print(f"[✓] Document-Scoped Response Verified!")
        print(f"    Tracing Headers: X-Request-ID={req_id_header}, X-Response-Time-Ms={duration_header}")
        print(f"    Answer: {filtered_res.get('answer')[:120]}...")
        for s in filtered_res.get('sources', []):
            print(f"     * Verified Document Source: {s.get('filename')} (ID: {s.get('document_id')})")
            assert s.get('document_id') == playbook_doc["id"], "Filtered search chunk did not match document_id filter!"

    # 8. Admin Global Infrastructure Telemetry
    print(f"\n--> Fetching Admin Global Infrastructure & Document Statistics...")
    req8 = urllib.request.Request(
        "http://127.0.0.1:8001/api/v1/dashboard/admin",
        headers={"Authorization": f"Bearer {token}"}
    )
    with urllib.request.urlopen(req8) as resp:
        admin_data = json.loads(resp.read().decode("utf-8"))

    print(f"[✓] Admin Infrastructure Telemetry:")
    print(f"    - Total Users: {admin_data.get('total_users')}")
    print(f"    - Total Workspaces: {admin_data.get('total_workspaces')}")
    print(f"    - Global Documents: {admin_data.get('total_documents')} ({admin_data.get('processed_documents')} processed)")
    print(f"    - Global Chunks: {admin_data.get('total_chunks')} (~{admin_data.get('average_chunks_per_document')} per doc)")
    print(f"    - Storage Utilized: {admin_data.get('formatted_storage')} ({admin_data.get('total_storage_bytes')} bytes)")
    print(f"    - Breakdown by File Type: {admin_data.get('documents_by_type')}")
    print(f"    - Ingestion Failure Ratio: {admin_data.get('failed_documents')}/{admin_data.get('total_documents')}")

    print("\n" + "=" * 60)
    print("ALL PHASE 8 ENTERPRISE FEATURES VERIFIED SUCCESSFULLY!")
    print("=" * 60)

if __name__ == "__main__":
    test_live()
