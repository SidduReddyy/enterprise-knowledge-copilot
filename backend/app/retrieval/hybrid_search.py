import logging
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.core.config import settings
from app.retrieval.vector_store import vector_store
from app.retrieval.keyword_search import keyword_searcher
from app.ingestion.embeddings import embedding_service

logger = logging.getLogger(__name__)


class HybridRetriever:
    """
    Hybrid Search Retriever combining dense vector cosine similarity
    and sparse keyword search using Reciprocal Rank Fusion (RRF) and linear score weighting.
    """

    def __init__(
        self,
        alpha: float = settings.HYBRID_ALPHA,  # 0.6 vector, 0.4 keyword
        rrf_k: int = 60,
    ):
        self.alpha = alpha
        self.rrf_k = rrf_k

    def retrieve(
        self,
        db: Session,
        workspace_id: str,
        query: str,
        top_k: int = settings.SIMILARITY_TOP_K,
        use_hybrid: bool = True,
        document_ids: List[str] = None,
        file_types: List[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Executes hybrid retrieval:
        1. Query embedding -> Dense Vector Search
        2. Query text -> Keyword Full-Text Search
        3. Reciprocal Rank Fusion (RRF) + weighted score combination
        Supports document_ids and file_types filtering.
        """
        # Dense vector search
        query_embedding = embedding_service.get_query_embedding(query)
        vector_results = vector_store.similarity_search(
            db=db,
            workspace_id=workspace_id,
            query_embedding=query_embedding,
            top_k=top_k * 2,
            document_ids=document_ids,
            file_types=file_types,
        )

        if not use_hybrid:
            return vector_results[:top_k]

        # Keyword search
        keyword_results = keyword_searcher.search(
            db=db,
            workspace_id=workspace_id,
            query_text=query,
            top_k=top_k * 2,
            document_ids=document_ids,
            file_types=file_types,
        )

        # Merge using Reciprocal Rank Fusion (RRF)
        # score = alpha * (1 / (rrf_k + rank_v)) + (1 - alpha) * (1 / (rrf_k + rank_k))
        chunk_map: Dict[str, Dict[str, Any]] = {}
        rrf_scores: Dict[str, float] = {}

        # Vector rankings
        for rank, item in enumerate(vector_results, start=1):
            cid = item["chunk_id"]
            chunk_map[cid] = item
            rrf_score = self.alpha * (1.0 / (self.rrf_k + rank))
            rrf_scores[cid] = rrf_scores.get(cid, 0.0) + rrf_score

        # Keyword rankings
        for rank, item in enumerate(keyword_results, start=1):
            cid = item["chunk_id"]
            if cid not in chunk_map:
                chunk_map[cid] = item
            rrf_score = (1.0 - self.alpha) * (1.0 / (self.rrf_k + rank))
            rrf_scores[cid] = rrf_scores.get(cid, 0.0) + rrf_score

        # Sort by composite RRF score
        sorted_chunk_ids = sorted(
            rrf_scores.keys(), key=lambda k: rrf_scores[k], reverse=True
        )

        final_results = []
        for cid in sorted_chunk_ids[:top_k]:
            item = chunk_map[cid].copy()
            # Normalize composite score for downstream filtering
            item["score"] = round(min(1.0, rrf_scores[cid] * 35.0), 4)
            final_results.append(item)

        return final_results


hybrid_retriever = HybridRetriever()
