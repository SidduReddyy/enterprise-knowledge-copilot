import re
import logging
from typing import List, Dict, Any
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.models.document import DocumentChunk, Document
from app.core.config import settings

logger = logging.getLogger(__name__)


class KeywordSearcher:
    """
    Keyword and BM25 / PostgreSQL full-text search (tsvector & tsquery).
    """

    def search(
        self,
        db: Session,
        workspace_id: str,
        query_text: str,
        top_k: int = settings.SIMILARITY_TOP_K,
        document_ids: List[str] = None,
        file_types: List[str] = None,
    ) -> List[Dict[str, Any]]:
        results = []
        is_postgres = db.bind.dialect.name == "postgresql"

        # Sanitize query for PostgreSQL tsquery
        words = re.findall(r"\b\w+\b", query_text)
        if not words:
            return []

        if is_postgres:
            try:
                where_clauses = [
                    "c.workspace_id = :ws_id",
                    "to_tsvector('english', c.content) @@ plainto_tsquery('english', :query)"
                ]
                params = {
                    "query": query_text,
                    "ws_id": workspace_id,
                    "limit": top_k,
                }
                if document_ids:
                    where_clauses.append("c.document_id = ANY(:doc_ids)")
                    params["doc_ids"] = document_ids
                if file_types:
                    where_clauses.append("d.file_type = ANY(:file_types)")
                    params["file_types"] = [ft.lower().lstrip(".") for ft in file_types]

                where_sql = " AND ".join(where_clauses)

                # Rank chunks using ts_rank_cd
                sql = text(f"""
                    SELECT 
                        c.id,
                        c.document_id,
                        c.workspace_id,
                        c.chunk_index,
                        c.content,
                        c.metadata_json,
                        d.filename,
                        ts_rank_cd(to_tsvector('english', c.content), plainto_tsquery('english', :query)) as rank
                    FROM document_chunks c
                    JOIN documents d ON c.document_id = d.id
                    WHERE {where_sql}
                    ORDER BY rank DESC
                    LIMIT :limit;
                """)
                rows = db.execute(sql, params).fetchall()

                for row in rows:
                    meta = row.metadata_json or {}
                    # Normalize rank roughly between 0 and 1
                    norm_score = min(1.0, float(row.rank) * 2.0)
                    results.append({
                        "chunk_id": row.id,
                        "document_id": row.document_id,
                        "filename": row.filename,
                        "chunk_index": row.chunk_index,
                        "content": row.content,
                        "page": meta.get("page", 1),
                        "score": norm_score,
                    })
                if results:
                    return results
            except Exception as e:
                logger.warning(f"Postgres tsvector search failed, falling back to lexical search: {e}")

        # Fallback lexical term-frequency matching
        query = (
            db.query(DocumentChunk, Document.filename, Document.file_type)
            .join(Document, DocumentChunk.document_id == Document.id)
            .filter(DocumentChunk.workspace_id == workspace_id)
        )
        if document_ids:
            query = query.filter(DocumentChunk.document_id.in_(document_ids))
        if file_types:
            clean_types = [ft.lower().lstrip(".") for ft in file_types]
            query = query.filter(Document.file_type.in_(clean_types))

        chunks = query.all()

        query_tokens = [w.lower() for w in words]
        scored = []

        for chunk, filename, _ in chunks:
            content_lower = chunk.content.lower()
            token_matches = sum(1 for t in query_tokens if t in content_lower)
            if token_matches > 0:
                score = token_matches / max(len(query_tokens), 1)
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


keyword_searcher = KeywordSearcher()
