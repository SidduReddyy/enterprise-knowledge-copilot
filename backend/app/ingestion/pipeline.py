import os
import logging
from sqlalchemy.orm import Session
from app.models.document import Document
from app.ingestion.parsers import extract_document_content, DocumentParseError
from app.ingestion.chunker import TokenAwareRecursiveChunker
from app.ingestion.embeddings import embedding_service
from app.ingestion.storage import store_chunks_and_embeddings

logger = logging.getLogger(__name__)


def process_document_pipeline(document_id: str, db: Session) -> Document:
    """
    End-to-End Ingestion Pipeline:
    1. Status: PENDING -> PROCESSING
    2. Document text extraction (PDF / DOCX / TXT)
    3. Text cleaning & normalization
    4. Token-aware recursive chunking with overlap & metadata preservation
    5. Dense vector embedding generation (text-embedding-3-small, 1536-dim)
    6. Vector storage in PostgreSQL pgvector + tsvector full-text index
    7. Status: PROCESSING -> COMPLETED (or FAILED on error)
    """
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise ValueError(f"Document with ID {document_id} not found in database.")

    doc.status = "PROCESSING"
    doc.error_message = None
    db.commit()

    try:
        # Verify file existence on disk
        if not os.path.exists(doc.storage_path):
            raise FileNotFoundError(f"Underlying file not found at storage path: {doc.storage_path}")

        # 1. Parse & Clean text content
        pages = extract_document_content(doc.storage_path, doc.file_type)
        logger.info(f"Extracted {len(pages)} page(s)/section(s) from '{doc.filename}'")

        # 2. Token-aware semantic chunking
        chunker = TokenAwareRecursiveChunker()
        chunks = chunker.chunk_document_pages(
            pages=pages,
            document_id=doc.id,
            workspace_id=doc.workspace_id,
            filename=doc.filename,
        )
        logger.info(f"Chunked '{doc.filename}' into {len(chunks)} discrete token-bounded chunks")

        if not chunks:
            raise DocumentParseError("Document contained no readable text blocks after cleaning.")

        # 3. Dense Embedding Generation (text-embedding-3-small)
        chunk_texts = [c.content for c in chunks]
        embeddings = embedding_service.get_embeddings(chunk_texts)

        # 4. Storage in PostgreSQL pgvector
        store_chunks_and_embeddings(
            db=db,
            document=doc,
            chunks=chunks,
            embeddings=embeddings,
        )

        return doc

    except Exception as e:
        logger.error(f"Ingestion pipeline failed for document '{doc.filename}' ({doc.id}): {e}", exc_info=True)
        doc.status = "FAILED"
        doc.error_message = str(e)
        db.commit()
        return doc
