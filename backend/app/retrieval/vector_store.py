import math
import logging
from typing import List, Dict, Any
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.models.document import DocumentChunk, Document
from app.core.config import settings

logger = logging.getLogger(__name__)


def cosine_similarity(v1: List[float], v2: List[float]) -> float:
    """Calculate cosine similarity between two float vectors."""
    dot_product = sum(a * b for a, b in zip(v1, v2))
    norm_a = math.sqrt(sum(a * a for a in v1))
    norm_b = math.sqrt(sum(b * b for b in v2))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot_product / (norm_a * norm_b)


class VectorStore:
    """
    Vector similarity search over pgvector in PostgreSQL with workspace-level isolation.
    """

    def similarity_search(
        self,
        db: Session,
        workspace_id: str,
        query_embedding: List[float],
        top_k: int = settings.SIMILARITY_TOP_K,
    ) -> List[Dict[str, Any]]:
        """
        Executes vector cosine similarity search for chunks strictly within the workspace.
        """
        results = []
        is_postgres = db.bind.dialect.name == "postgresql"

        if is_postgres:
            try:
                # Cosine distance in pgvector: <=> operator. Cosine similarity = 1 - distance
                sql = text("""
                    SELECT 
                        c.id,
                        c.document_id,
                        c.workspace_id,
                        c.chunk_index,
                        c.content,
                        c.metadata_json,
                        d.filename,
                        1 - (c.embedding <=> cast(:query_emb as vector)) AS similarity
                    FROM document_chunks c
                    JOIN documents d ON c.document_id = d.id
                    WHERE c.workspace_id = :ws_id
                    ORDER BY c.embedding <=> cast(:query_emb as vector) ASC
                    LIMIT :limit;
                """)
                rows = db.execute(
                    sql,
                    {
                        "query_emb": str(query_embedding),
                        "ws_id": workspace_id,
                        "limit": top_k,
                    },
                ).fetchall()

                for row in rows:
                    meta = row.metadata_json or {}
                    results.append({
                        "chunk_id": row.id,
                        "document_id": row.document_id,
                        "filename": row.filename,
                        "chunk_index": row.chunk_index,
                        "content": row.content,
                        "page": meta.get("page", 1),
                        "score": float(row.similarity) if row.similarity is not None else 0.0,
                    })
                return results
            except Exception as e:
                logger.warning(f"pgvector query failed, falling back to Python-side search: {e}")

        # Fallback for SQLite/test environments: calculate similarity in memory
        chunks = (
            db.query(DocumentChunk, Document.filename)
            .join(Document, DocumentChunk.document_id == Document.id)
            .filter(DocumentChunk.workspace_id == workspace_id)
            .all()
        )

        scored = []
        for chunk, filename in chunks:
            emb = chunk.embedding
            # If embedding is stored as json/list or string
            if isinstance(emb, str):
                import json
                try:
                    emb = json.loads(emb)
                except Exception:
                    emb = []
            
            score = cosine_similarity(query_embedding, emb) if emb else 0.0
            meta = chunk.metadata_json or {}
            scored.append({
                "chunk_id": chunk.id,
                "document_id": chunk.document_id,
                "filename": filename,
                "chunk_index": chunk.chunk_index,
                "content": chunk.content,
                "page": meta.get("page", 1),
                "score": score,
            })

        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:top_k]


vector_store = VectorStore()
