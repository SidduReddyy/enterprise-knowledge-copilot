from datetime import timedelta
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.core.security import create_access_token, verify_password
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember
from app.models.document import Document, DocumentChunk
from app.models.conversation import Conversation, Message


def test_user_registration_and_password_hashing(client: TestClient, db_session: Session):
    # 1. Register new user
    payload = {
        "email": "alice@security.corp",
        "password": "StrongPassword2026!",
        "full_name": "Alice Security Engineer",
    }
    res = client.post("/api/v1/auth/register", json=payload)
    assert res.status_code == 201
    user_data = res.json()
    assert user_data["email"] == "alice@security.corp"
    assert "password" not in user_data

    # Verify password in DB is hashed and not plaintext
    db_user = db_session.query(User).filter(User.email == "alice@security.corp").first()
    assert db_user is not None
    assert db_user.hashed_password != "StrongPassword2026!"
    assert verify_password("StrongPassword2026!", db_user.hashed_password) is True

    # 2. Reject duplicate email
    dup_res = client.post("/api/v1/auth/register", json=payload)
    assert dup_res.status_code == 400
    assert "already exists" in dup_res.json()["detail"]


def test_login_authentication_and_invalid_passwords(client: TestClient, db_session: Session):
    # Register user
    client.post(
        "/api/v1/auth/register",
        json={"email": "bob@security.corp", "password": "CorrectPassword123!"},
    )

    # 1. Login with correct password
    success_res = client.post(
        "/api/v1/auth/login",
        json={"email": "bob@security.corp", "password": "CorrectPassword123!"},
    )
    assert success_res.status_code == 200
    token = success_res.json()["access_token"]
    assert len(token) > 20

    # 2. Login with incorrect password -> 401
    wrong_pw_res = client.post(
        "/api/v1/auth/login",
        json={"email": "bob@security.corp", "password": "WrongPassword!"},
    )
    assert wrong_pw_res.status_code == 401
    assert "Incorrect email or password" in wrong_pw_res.json()["detail"]

    # 3. Login with non-existent email -> 401
    unknown_email_res = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@security.corp", "password": "AnyPassword123!"},
    )
    assert unknown_email_res.status_code == 401

    # 4. Deactivated user login -> 400
    db_user = db_session.query(User).filter(User.email == "bob@security.corp").first()
    db_user.is_active = False
    db_session.commit()

    deactivated_res = client.post(
        "/api/v1/auth/login",
        json={"email": "bob@security.corp", "password": "CorrectPassword123!"},
    )
    assert deactivated_res.status_code == 400
    assert "deactivated" in deactivated_res.json()["detail"]


def test_jwt_token_validation_expired_and_tampered(client: TestClient, db_session: Session):
    # Create active user
    client.post(
        "/api/v1/auth/register",
        json={"email": "charlie@security.corp", "password": "CharliePassword1!"},
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "charlie@security.corp", "password": "CharliePassword1!"},
    )
    valid_token = login_res.json()["access_token"]

    # 1. Valid token succeeds
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {valid_token}"})
    assert res.status_code == 200
    assert res.json()["email"] == "charlie@security.corp"

    # 2. Unauthorized access without token -> 401
    no_token_res = client.get("/api/v1/auth/me")
    assert no_token_res.status_code == 401

    # 3. Access with tampered / malformed token -> 401
    tampered_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer this_is_a_tampered_invalid_token"},
    )
    assert tampered_res.status_code == 401

    # 4. Access with explicitly expired token -> 401
    db_user = db_session.query(User).filter(User.email == "charlie@security.corp").first()
    expired_token = create_access_token(
        subject=db_user.id,
        expires_delta=timedelta(minutes=-10),  # expired 10 minutes ago
    )
    expired_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert expired_res.status_code == 401
    assert "session expired" in expired_res.json()["detail"]


def test_workspace_tenancy_isolation_and_rbac(client: TestClient, db_session: Session):
    # Register User A (Alpha Corp)
    client.post(
        "/api/v1/auth/register",
        json={"email": "alpha_owner@corp.com", "password": "Password123!"},
    )
    login_a = client.post(
        "/api/v1/auth/login",
        json={"email": "alpha_owner@corp.com", "password": "Password123!"},
    ).json()["access_token"]
    headers_a = {"Authorization": f"Bearer {login_a}"}

    # Register User B (Beta Corp)
    client.post(
        "/api/v1/auth/register",
        json={"email": "beta_owner@corp.com", "password": "Password123!"},
    )
    login_b = client.post(
        "/api/v1/auth/login",
        json={"email": "beta_owner@corp.com", "password": "Password123!"},
    ).json()["access_token"]
    headers_b = {"Authorization": f"Bearer {login_b}"}

    # User A creates Workspace A
    ws_a_res = client.post(
        "/api/v1/workspaces",
        json={"name": "Alpha Confidential", "description": "Alpha Vault"},
        headers=headers_a,
    )
    assert ws_a_res.status_code == 201
    ws_a_id = ws_a_res.json()["id"]

    # User B creates Workspace B
    ws_b_res = client.post(
        "/api/v1/workspaces",
        json={"name": "Beta Confidential", "description": "Beta Vault"},
        headers=headers_b,
    )
    assert ws_b_res.status_code == 201
    ws_b_id = ws_b_res.json()["id"]

    # 1. Cross-Tenant Isolation: User B tries to view Workspace A metadata -> 403 Forbidden!
    forbidden_meta = client.get(f"/api/v1/workspaces/{ws_a_id}", headers=headers_b)
    assert forbidden_meta.status_code == 403
    assert "Access denied" in forbidden_meta.json()["detail"]

    # 2. Cross-Tenant Isolation: User B tries to list Workspace A documents -> 403 Forbidden!
    forbidden_docs = client.get(f"/api/v1/documents?workspace_id={ws_a_id}", headers=headers_b)
    assert forbidden_docs.status_code == 403

    # 3. Cross-Tenant Isolation: User B tries to query Workspace A chat -> 403 Forbidden!
    forbidden_chat = client.post(
        "/api/v1/chat",
        json={"workspace_id": ws_a_id, "query": "What is secret alpha data?"},
        headers=headers_b,
    )
    assert forbidden_chat.status_code == 403

    # 4. Role Enforcement: Add User B as 'viewer' to Workspace A
    user_b = db_session.query(User).filter(User.email == "beta_owner@corp.com").first()
    add_member_res = client.post(
        f"/api/v1/workspaces/{ws_a_id}/members",
        json={"user_id": user_b.id, "role": "viewer"},
        headers=headers_a,
    )
    assert add_member_res.status_code == 201

    # Now User B can view documents in Workspace A
    view_docs_res = client.get(f"/api/v1/documents?workspace_id={ws_a_id}", headers=headers_b)
    assert view_docs_res.status_code == 200

    # But User B with 'viewer' role CANNOT upload documents to Workspace A (requires 'member' role) -> 403 Forbidden!
    upload_forbidden = client.post(
        "/api/v1/documents/upload",
        data={"workspace_id": ws_a_id},
        files={"file": ("test.txt", b"secret info", "text/plain")},
        headers=headers_b,
    )
    assert upload_forbidden.status_code == 403
    assert "Insufficient permissions" in upload_forbidden.json()["detail"]


def test_database_cascading_deletion(client: TestClient, db_session: Session):
    # Setup user and workspace
    client.post(
        "/api/v1/auth/register",
        json={"email": "cascade_test@security.corp", "password": "Password123!"},
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "cascade_test@security.corp", "password": "Password123!"},
    ).json()
    token = login_res["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create workspace
    ws_res = client.post(
        "/api/v1/workspaces",
        json={"name": "Temporary Workspace", "description": "To be deleted"},
        headers=headers,
    )
    ws_id = ws_res.json()["id"]

    # Upload document
    upload_res = client.post(
        "/api/v1/documents/upload",
        data={"workspace_id": ws_id},
        files={"file": ("temp.txt", b"Temporary text content to test cascade", "text/plain")},
        headers=headers,
    )
    assert upload_res.status_code == 201
    doc_id = upload_res.json()["id"]

    # Verify document exists
    assert db_session.query(Document).filter(Document.id == doc_id).first() is not None

    # Delete workspace directly
    ws = db_session.query(Workspace).filter(Workspace.id == ws_id).first()
    db_session.delete(ws)
    db_session.commit()

    # Verify cascading deletion: document and chunks must be deleted
    assert db_session.query(Document).filter(Document.id == doc_id).first() is None
    assert db_session.query(DocumentChunk).filter(DocumentChunk.workspace_id == ws_id).count() == 0
    assert db_session.query(WorkspaceMember).filter(WorkspaceMember.workspace_id == ws_id).count() == 0
