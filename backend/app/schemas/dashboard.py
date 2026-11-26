from typing import List, Dict, Any
from pydantic import BaseModel
from app.schemas.document import DocumentResponse
from app.schemas.chat import ConversationResponse


class DashboardStatsResponse(BaseModel):
    total_documents: int
    processed_documents: int
    failed_documents: int
    total_chunks: int
    total_conversations: int
    recent_documents: List[DocumentResponse]
    recent_conversations: List[ConversationResponse]


class AdminDashboardStatsResponse(BaseModel):
    total_users: int
    active_users: int
    total_workspaces: int
    total_documents: int
    processed_documents: int
    failed_documents: int
    total_chunks: int
    total_storage_bytes: int
    formatted_storage: str
    documents_by_type: Dict[str, int]
    average_chunks_per_document: float
    system_status: Dict[str, Any]
