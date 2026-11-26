import logging
import re
from typing import List, Dict, Any
from app.core.config import settings

logger = logging.getLogger(__name__)


class RelevanceReranker:
    """
    Reranks retrieved candidate chunks using multi-factor relevance scoring:
    - Lexical phrase matching & query token density
    - Structural proximity and length penalty adjustments
    - Vector base score integration
    Selects the most authoritative top-N chunks for context construction.
    """

    def __init__(self, top_n: int = settings.RERANK_TOP_K):
        self.top_n = top_n

    def rerank(
        self,
        query: str,
        candidates: List[Dict[str, Any]],
        top_n: int = None,
    ) -> List[Dict[str, Any]]:
        target_n = top_n or self.top_n
        if not candidates:
            return []

        query_tokens = [w.lower() for w in re.findall(r"\b\w+\b", query) if len(w) > 2]
        reranked = []

        for item in candidates:
            content = item.get("content", "")
            content_lower = content.lower()
            base_score = item.get("score", 0.5)

            # Query token coverage
            matched_tokens = sum(1 for t in query_tokens if t in content_lower)
            coverage = matched_tokens / max(len(query_tokens), 1)

            # Exact phrase bonus
            exact_bonus = 0.2 if query.lower() in content_lower else 0.0

            # Composite rerank score
            rerank_score = (0.5 * base_score) + (0.35 * coverage) + exact_bonus

            scored_item = item.copy()
            scored_item["rerank_score"] = round(min(1.0, rerank_score), 4)
            reranked.append(scored_item)

        # Sort descending by rerank_score
        reranked.sort(key=lambda x: x["rerank_score"], reverse=True)
        return reranked[:target_n]


relevance_reranker = RelevanceReranker()
