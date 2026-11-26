import os
import pytest
from app.ingestion.parsers import parse_txt, extract_document_content
from app.ingestion.chunker import RecursiveCharacterChunker
from app.ingestion.embeddings import embedding_service


def test_parse_txt():
    # Locate sample doc relative to this test file
    sample_text_path = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "sample_docs", "enterprise_security_policy.txt")
    )
    assert os.path.exists(sample_text_path)

    extracted = parse_txt(sample_text_path)
    assert len(extracted) == 1
    assert "ENTERPRISE INFORMATION SECURITY POLICY" in extracted[0]["text"]
    assert extracted[0]["page"] == 1


def test_recursive_chunker():
    chunker = RecursiveCharacterChunker(chunk_size=300, chunk_overlap=50)
    sample_pages = [
        {
            "text": (
                "Section 1: Data Encryption Standards. All data in transit must use TLS 1.3 encryption. "
                "Data at rest must be encrypted using AES-256-GCM. " * 5
            ),
            "page": 1,
        }
    ]

    chunks = chunker.chunk_document_pages(sample_pages, base_metadata={"test": True})
    assert len(chunks) > 1
    for c in chunks:
        assert len(c.content) <= 350
        assert c.page == 1
        assert c.metadata["test"] is True


def test_embedding_service():
    texts = ["Enterprise data security", "Cloud computing architecture"]
    embeddings = embedding_service.get_embeddings(texts)

    assert len(embeddings) == 2
    for emb in embeddings:
        assert len(emb) == 1536  # Standard text-embedding-3-small dimension
        norm = sum(x * x for x in emb)
        assert pytest.approx(norm, 0.01) == 1.0
