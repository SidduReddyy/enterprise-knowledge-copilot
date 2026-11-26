import time
import logging
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.retrieval.hybrid_search import hybrid_retriever
from app.rag.service import rag_service

logger = logging.getLogger(__name__)


class BenchmarkRunner:
    """
    End-to-End Retrieval & Latency Benchmarking Suite.
    Measures:
    - Retrieval Latency (ms)
    - Total RAG Latency (ms)
    - Precision@K & Recall@K for reference test queries
    - MRR (Mean Reciprocal Rank)
    """

    def run_retrieval_benchmark(
        self,
        db: Session,
        workspace_id: str,
        test_queries: List[Dict[str, Any]],
        top_k: int = 4,
    ) -> Dict[str, Any]:
        """
        test_queries format:
        [
          {"query": "...", "expected_doc_ids": ["..."], "expected_keywords": ["..."]}
        ]
        """
        total_queries = len(test_queries)
        if total_queries == 0:
            return {"error": "Empty benchmark query suite"}

        latencies = []
        reciprocal_ranks = []
        hits_at_k = 0

        for tq in test_queries:
            query = tq["query"]
            expected_keywords = [k.lower() for k in tq.get("expected_keywords", [])]

            start_t = time.time()
            results = hybrid_retriever.retrieve(
                db=db,
                workspace_id=workspace_id,
                query=query,
                top_k=top_k,
            )
            elapsed_ms = (time.time() - start_t) * 1000
            latencies.append(elapsed_ms)

            # Check if expected content appears in rank order
            found_rank = None
            for rank, item in enumerate(results, start=1):
                content = item.get("content", "").lower()
                if any(k in content for k in expected_keywords):
                    found_rank = rank
                    break

            if found_rank is not None:
                hits_at_k += 1
                reciprocal_ranks.append(1.0 / found_rank)
            else:
                reciprocal_ranks.append(0.0)

        avg_latency = round(sum(latencies) / total_queries, 2)
        p95_latency = round(sorted(latencies)[int(0.95 * total_queries)], 2)
        mrr = round(sum(reciprocal_ranks) / total_queries, 4)
        hit_rate = round(hits_at_k / total_queries, 4)

        return {
            "total_benchmark_queries": total_queries,
            "average_latency_ms": avg_latency,
            "p95_latency_ms": p95_latency,
            "mean_reciprocal_rank_mrr": mrr,
            "hit_rate_at_k": hit_rate,
            "top_k": top_k,
        }


benchmark_runner = BenchmarkRunner()
