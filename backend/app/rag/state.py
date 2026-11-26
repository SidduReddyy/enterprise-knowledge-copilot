from typing import List, Dict, Any, Optional
from typing_extensions import TypedDict


class RagState(TypedDict):
    """
    Represents the operational state of the LangGraph Enterprise RAG pipeline.
    """
    # Inputs & Database
    workspace_id: str
    query: str
    conversation_id: Optional[str]
    history: List[Dict[str, str]]
    use_hybrid: bool
    use_rerank: bool
    document_ids: Optional[List[str]]
    file_types: Optional[List[str]]
    db: Any

    # Retry Loop & Guidance
    retry_count: int
    max_retries: int
    rewrite_guidance: Optional[str]

    # Retrieval & Grading State
    rewritten_query: str
    retrieved_chunks: List[Dict[str, Any]]
    reranked_chunks: List[Dict[str, Any]]
    is_relevant: bool
    relevance_reasoning: str

    # Generation & Validation State
    generation: str
    citations: List[Dict[str, Any]]
    validated_citations: List[Dict[str, Any]]
    confidence_score: float
    error: Optional[str]
