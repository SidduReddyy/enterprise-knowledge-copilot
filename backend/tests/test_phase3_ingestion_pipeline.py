import os
import io
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from docx import Document as DocxDocument
from pypdf import PdfWriter

from app.ingestion.validator import validate_file_metadata, FileValidationError
from app.ingestion.cleaner import clean_text
from app.ingestion.chunker import TokenAwareRecursiveChunker, count_tokens
from app.ingestion.parsers import parse_txt, parse_docx, parse_pdf, extract_document_content
from app.ingestion.pipeline import process_document_pipeline
from app.models.user import User
from app.models.workspace import Workspace
from app.models.document import Document, DocumentChunk


def test_validator_rules():
    # 1. Empty file
    with pytest.raises(FileValidationError, match="File is empty"):
        validate_file_metadata("test.txt", b"", "ws-123")

    # 2. Unsupported extension
    with pytest.raises(FileValidationError, match="Unsupported file format"):
        validate_file_metadata("malicious.exe", b"MZ...", "ws-123")

    # 3. Disguised corrupted PDF
    with pytest.raises(FileValidationError, match="signature does not match"):
        validate_file_metadata("fake.pdf", b"This is not a real PDF file header", "ws-123")

    # 4. Valid PDF magic bytes pass validation
    ext = validate_file_metadata("valid.pdf", b"%PDF-1.4\n%...", "ws-123")
    assert ext == "pdf"


def test_text_cleaner():
    dirty_text = "Corporate\u00a0Policy\u201cRules\u201d\r\n\r\n\r\n\r\nLine   with   spaces\x00\x08."
    cleaned = clean_text(dirty_text)

    # Unicode NBSP normalized, curly quotes normalized to straight quotes
    assert '"Rules"' in cleaned
    # Carriage returns normalized, duplicate newlines collapsed
    assert "\r" not in cleaned
    assert "\n\n\n" not in cleaned
    # Non-printable control characters stripped
    assert "\x00" not in cleaned
    assert "\x08" not in cleaned
    # Spaces collapsed
    assert "Line with spaces." in cleaned


def test_token_aware_chunker():
    chunker = TokenAwareRecursiveChunker(chunk_size=200, chunk_overlap=40)
    sample_pages = [
        {"text": "Paragraph 1: Enterprise Knowledge Copilot provides grounded intelligence. " * 3, "page": 1},
        {"text": "Paragraph 2: The system uses LangGraph to eliminate hallucinations. " * 3, "page": 2},
    ]

    chunks = chunker.chunk_document_pages(
        pages=sample_pages,
        document_id="doc-999",
        workspace_id="ws-888",
        filename="overview.txt",
    )

    assert len(chunks) >= 2
    for idx, c in enumerate(chunks):
        assert c.chunk_index == idx
        assert c.metadata["document_id"] == "doc-999"
        assert c.metadata["workspace_id"] == "ws-888"
        assert c.metadata["filename"] == "overview.txt"
        assert c.token_count > 0
        assert c.page in [1, 2]


def test_parse_docx_and_pdf(tmp_path):
    # 1. Create real DOCX file
    docx_file = tmp_path / "test_contract.docx"
    doc = DocxDocument()
    doc.add_heading("Service Agreement 2026", 0)
    doc.add_paragraph("This agreement governs the enterprise license.")
    table = doc.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Tier"
    table.rows[0].cells[1].text = "Enterprise"
    doc.save(str(docx_file))

    extracted_docx = parse_docx(str(docx_file))
    assert len(extracted_docx) == 1
    assert "Service Agreement 2026" in extracted_docx[0]["text"]
    assert "Tier | Enterprise" in extracted_docx[0]["text"]

    # 2. Create real PDF file
    pdf_file = tmp_path / "test_report.pdf"
    writer = PdfWriter()
    writer.add_blank_page(width=72, height=72)
    with open(str(pdf_file), "wb") as f:
        writer.write(f)

    # Empty blank page raises DocumentParseError gracefully
    with pytest.raises(Exception):
        parse_pdf(str(pdf_file))


def test_full_document_ingestion_api(client: TestClient, db_session: Session):
    # Setup user & workspace
    client.post(
        "/api/v1/auth/register",
        json={"email": "ingestion_user@corp.com", "password": "Password123!"},
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "ingestion_user@corp.com", "password": "Password123!"},
    ).json()
    headers = {"Authorization": f"Bearer {login_res['access_token']}"}

    ws_res = client.post(
        "/api/v1/workspaces",
        json={"name": "Ingestion Vault", "description": "Testing pipeline"},
        headers=headers,
    )
    ws_id = ws_res.json()["id"]

    # 1. Upload valid document
    file_content = (
        b"Enterprise Incident Management SLA.\n\n"
        b"Severity 1 breaches require Incident Commander mobilization in 15 minutes.\n\n"
        b"Data at rest must be encrypted with AES-256-GCM cipher suites."
    )
    upload_res = client.post(
        "/api/v1/documents/upload",
        data={"workspace_id": ws_id},
        files={"file": ("incident_sla.txt", file_content, "text/plain")},
        headers=headers,
    )
    assert upload_res.status_code == 201
    doc_data = upload_res.json()
    doc_id = doc_data["id"]
    assert doc_data["filename"] == "incident_sla.txt"

    # Run processing pipeline synchronously for test
    process_document_pipeline(doc_id, db_session)

    # Verify status is COMPLETED
    updated_doc = client.get(f"/api/v1/documents/{doc_id}", headers=headers).json()
    assert updated_doc["status"] == "COMPLETED"
    assert updated_doc["chunk_count"] > 0
    assert updated_doc["error_message"] is None

    # Inspect chunks endpoint
    chunks_res = client.get(f"/api/v1/documents/{doc_id}/chunks", headers=headers)
    assert chunks_res.status_code == 200
    chunks = chunks_res.json()
    assert len(chunks) == updated_doc["chunk_count"]
    assert "Incident Commander" in chunks[0]["content"]

    # 2. Reject duplicate upload
    dup_res = client.post(
        "/api/v1/documents/upload",
        data={"workspace_id": ws_id},
        files={"file": ("incident_sla.txt", file_content, "text/plain")},
        headers=headers,
    )
    assert dup_res.status_code == 400
    assert "already exists in this workspace" in dup_res.json()["detail"]

    # 3. Handle corrupted/unreadable document
    corrupt_doc = Document(
        workspace_id=ws_id,
        filename="corrupted.pdf",
        file_type="pdf",
        file_size=50,
        storage_path="/tmp/non_existent_corrupted_file.pdf",
        status="PENDING",
    )
    db_session.add(corrupt_doc)
    db_session.commit()

    # Processing fails gracefully and updates status to FAILED
    result_doc = process_document_pipeline(corrupt_doc.id, db_session)
    assert result_doc.status == "FAILED"
    assert "not found at storage path" in result_doc.error_message
