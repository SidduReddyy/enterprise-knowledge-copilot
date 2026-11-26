from typing import List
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
