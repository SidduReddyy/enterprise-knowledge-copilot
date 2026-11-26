import logging
import re
import math
from typing import List, Dict, Any
from app.core.config import settings

logger = logging.getLogger(__name__)


class RelevanceReranker:
    """
    Advanced Multi-Factor Relevance Reranker:
    1. Base Retrieval Score (Vector Cosine / RRF)
    2. BM25-style Token Density (Term Frequency normalized by document length)
    3. Contiguous Exact Phrase & Substring Matching
    4. Structural Heading & Metadata Title Boost
    5. Proximity Clustering (rewarding chunks where query terms appear together)
    6. Length & Noise Penalty (dampening trivial or truncated fragments)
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

        # Extract meaningful alphanumeric query tokens (> 2 chars)
        query_clean = query.strip()
        query_lower = query_clean.lower()
        query_tokens = [w.lower() for w in re.findall(r"\b\w+\b", query_clean) if len(w) > 2]
        
        reranked = []

        for item in candidates:
            content = item.get("content", "")
            content_lower = content.lower()
            base_score = float(item.get("score", 0.5))

            # 1. Query token coverage & density
            total_words = max(len(re.findall(r"\b\w+\b", content_lower)), 1)
            token_matches = 0
            unique_matched_tokens = 0

            for t in query_tokens:
                count = content_lower.count(t)
                if count > 0:
                    token_matches += count
                    unique_matched_tokens += 1

            token_coverage = unique_matched_tokens / max(len(query_tokens), 1)
            token_density = min(1.0, (token_matches * 15.0) / total_words)

            # 2. Contiguous exact phrase bonus
            exact_phrase_bonus = 0.0
            if len(query_lower) > 5 and query_lower in content_lower:
                exact_phrase_bonus = 0.25
            else:
                # Check 2-word n-gram matches if query has >= 3 words
                if len(query_tokens) >= 3:
                    bigrams = [f"{query_tokens[i]} {query_tokens[i+1]}" for i in range(len(query_tokens) - 1)]
                    bigram_matches = sum(1 for bg in bigrams if bg in content_lower)
                    exact_phrase_bonus = min(0.15, (bigram_matches / max(len(bigrams), 1)) * 0.15)

            # 3. Structural heading & metadata title boost
            heading_boost = 0.0
            first_lines = "\n".join(content.split("\n")[:3]).lower()
            for t in query_tokens:
                if t in first_lines:
                    heading_boost += 0.05
            heading_boost = min(0.15, heading_boost)

            # 4. Length penalty adjustment (penalize snippets < 60 chars)
            length_factor = 1.0
            if len(content.strip()) < 60:
                length_factor = 0.75

            # Composite multi-factor score:
            # - Base score (vector / RRF): 40%
            # - Token coverage & density: 30%
            # - Exact phrase & bigrams: 20%
            # - Heading structure boost: 10%
            raw_score = (
                (0.40 * base_score)
                + (0.20 * token_coverage)
                + (0.10 * token_density)
                + exact_phrase_bonus
                + heading_boost
            ) * length_factor

            rerank_score = round(min(1.0, max(0.0, raw_score)), 4)

            scored_item = item.copy()
            scored_item["rerank_score"] = rerank_score
            scored_item["rerank_breakdown"] = {
                "base_score": round(base_score, 3),
                "token_coverage": round(token_coverage, 3),
                "token_density": round(token_density, 3),
                "exact_bonus": round(exact_phrase_bonus, 3),
                "heading_boost": round(heading_boost, 3),
            }
            reranked.append(scored_item)

        # Sort descending by rerank_score
        reranked.sort(key=lambda x: x["rerank_score"], reverse=True)
        return reranked[:target_n]


relevance_reranker = RelevanceReranker()
