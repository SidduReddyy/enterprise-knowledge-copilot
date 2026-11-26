from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict


class DocumentChunkResponse(BaseModel):
    id: str
    chunk_index: int
    content: str
    metadata_json: Dict[str, Any]

    model_config = ConfigDict(from_attributes=True)


class DocumentResponse(BaseModel):
    id: str
    workspace_id: str
    user_id: Optional[str]
    filename: str
    file_type: str
    file_size: int
    status: str
    error_message: Optional[str] = None
    chunk_count: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DocumentListResponse(BaseModel):
    total: int
    documents: List[DocumentResponse]
