import time
import logging
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.rag.workflow import rag_graph
from app.rag.state import RagState

logger = logging.getLogger(__name__)


class RagService:
    """
    High-level entry point orchestrating the advanced LangGraph RAG state machine,
    timing performance, and packaging source-grounded responses.
    """

    def answer_query(
        self,
        db: Session,
        workspace_id: str,
        query: str,
        conversation_id: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None,
        use_hybrid: bool = True,
        use_rerank: bool = True,
        document_ids: Optional[List[str]] = None,
        file_types: Optional[List[str]] = None,
        max_retries: int = 2,
    ) -> Dict[str, Any]:
        start_time = time.time()

        initial_state: RagState = {
            "workspace_id": workspace_id,
            "query": query,
            "conversation_id": conversation_id,
            "history": history or [],
            "use_hybrid": use_hybrid,
            "use_rerank": use_rerank,
            "document_ids": document_ids,
            "file_types": file_types,
            "db": db,
            "retry_count": 0,
            "max_retries": max_retries,
            "rewrite_guidance": None,
            "rewritten_query": "",
            "retrieved_chunks": [],
            "reranked_chunks": [],
            "is_relevant": False,
            "relevance_reasoning": "",
            "generation": "",
            "citations": [],
            "validated_citations": [],
            "confidence_score": 0.0,
            "error": None,
        }

        # Execute compiled LangGraph workflow
        final_state = rag_graph.invoke(initial_state)

        elapsed_ms = int((time.time() - start_time) * 1000)

        return {
            "answer": final_state.get("generation", ""),
            "citations": final_state.get("validated_citations", final_state.get("citations", [])),
            "rewritten_query": final_state.get("rewritten_query"),
            "confidence_score": final_state.get("confidence_score", 0.0),
            "latency_ms": elapsed_ms,
            "retry_count": final_state.get("retry_count", 0),
        }


rag_service = RagService()
