from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict


class Citation(BaseModel):
    document_id: str
    filename: str
    chunk_index: int
    page: Optional[int] = None
    excerpt: str
    score: float


class ChatRequest(BaseModel):
    workspace_id: str
    conversation_id: Optional[str] = None
    query: str
    use_hybrid_search: bool = True
    use_reranking: bool = True
    document_ids: Optional[List[str]] = None
    file_types: Optional[List[str]] = None


class ChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    answer: str
    sources: List[Citation]
    latency_ms: int
    rewritten_query: Optional[str] = None
    confidence_score: Optional[float] = None


class MessageResponse(BaseModel):
    id: str
    conversation_id: str
    sender: str
    content: str
    sources_json: List[Dict[str, Any]] = []
    latency_ms: Optional[int] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConversationResponse(BaseModel):
    id: str
    workspace_id: str
    title: str
    created_at: datetime
    updated_at: datetime
    messages: List[MessageResponse] = []

    model_config = ConfigDict(from_attributes=True)


class ConversationListResponse(BaseModel):
    total: int
    conversations: List[ConversationResponse]
