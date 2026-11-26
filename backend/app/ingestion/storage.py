import logging
from typing import List
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.document import Document, DocumentChunk
from app.ingestion.chunker import TextChunk

logger = logging.getLogger(__name__)


def store_chunks_and_embeddings(
    db: Session,
    document: Document,
    chunks: List[TextChunk],
    embeddings: List[List[float]],
) -> int:
    """
    Atomically persists document chunks and 1536-dimensional embeddings
    into PostgreSQL pgvector (or fallback SQLite).
    """
    try:
        # Clear any prior chunks for this document (idempotent re-ingestion)
        db.query(DocumentChunk).filter(DocumentChunk.document_id == document.id).delete()

        is_postgres = False
        try:
            if db.bind and db.bind.dialect.name == "postgresql":
                is_postgres = True
        except Exception:
            pass

        # Bulk insert chunks
        chunk_records = []
        for chunk, emb in zip(chunks, embeddings):
            record = DocumentChunk(
                document_id=document.id,
                workspace_id=document.workspace_id,
                chunk_index=chunk.chunk_index,
                content=chunk.content,
                metadata_json=chunk.metadata,
                embedding=emb,
            )
            if is_postgres:
                record.tsv_content = func.to_tsvector("english", chunk.content)
            else:
                record.tsv_content = None
            chunk_records.append(record)

        db.add_all(chunk_records)
        document.chunk_count = len(chunk_records)
        document.status = "COMPLETED"
        document.error_message = None
        db.commit()
        db.refresh(document)

        logger.info(
            f"Successfully stored {len(chunk_records)} vector chunks for document '{document.filename}' (ID: {document.id})"
        )
        return len(chunk_records)

    except Exception as e:
        db.rollback()
        logger.error(f"Failed to persist chunks for document {document.id}: {e}")
        document.status = "FAILED"
        document.error_message = f"Database storage error: {str(e)}"
        db.commit()
        raise
