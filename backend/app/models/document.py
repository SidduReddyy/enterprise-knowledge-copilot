import uuid
import json
from datetime import datetime, timezone
from typing import Any
from sqlalchemy import (
    Column,
    String,
    Integer,
    DateTime,
    ForeignKey,
    Text,
    JSON,
    CheckConstraint,
    Index,
)
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.types import TypeDecorator
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.config import settings

# Dialect-adaptive Vector type
try:
    from pgvector.sqlalchemy import Vector as PgVector

    class CompatibleVector(TypeDecorator):
        impl = Text
        cache_ok = True

        def __init__(self, dim=1536, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self.dim = dim

        def load_dialect_impl(self, dialect):
            if dialect.name == "postgresql":
                return dialect.type_descriptor(PgVector(self.dim))
            return dialect.type_descriptor(Text())

        def process_bind_param(self, value: Any, dialect: Any) -> Any:
            if dialect.name != "postgresql" and value is not None:
                if isinstance(value, list):
                    return json.dumps(value)
            return value

        def process_result_value(self, value: Any, dialect: Any) -> Any:
            if dialect.name != "postgresql" and value is not None:
                if isinstance(value, str):
                    try:
                        return json.loads(value)
                    except Exception:
                        return []
            return value

except ImportError:
    class CompatibleVector(TypeDecorator):
        impl = Text
        cache_ok = True

        def __init__(self, dim=1536, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self.dim = dim

        def process_bind_param(self, value: Any, dialect: Any) -> Any:
            if value is not None and isinstance(value, list):
                return json.dumps(value)
            return value

        def process_result_value(self, value: Any, dialect: Any) -> Any:
            if value is not None and isinstance(value, str):
                try:
                    return json.loads(value)
                except Exception:
                    return []
            return value


# Dialect-adaptive TSVECTOR type
class CompatibleTSVector(TypeDecorator):
    impl = Text
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(TSVECTOR())
        return dialect.type_descriptor(Text())


class Document(Base):
    __tablename__ = "documents"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    filename = Column(String(255), nullable=False)
    file_type = Column(String(50), nullable=False)
    file_size = Column(Integer, nullable=False)
    storage_path = Column(String(500), nullable=False)
    status = Column(String(50), default="PENDING", nullable=False, index=True)
    error_message = Column(Text, nullable=True)
    chunk_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    __table_args__ = (
        CheckConstraint("status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')", name="chk_document_status"),
        Index("idx_doc_workspace_status", "workspace_id", "status"),
        Index("idx_doc_filename", "filename"),
    )

    # Relationships
    workspace = relationship("Workspace", back_populates="documents")
    uploader = relationship("User", back_populates="documents")
    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")


class DocumentChunk(Base):
    __tablename__ = "document_chunks"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    chunk_index = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    metadata_json = Column(JSON, default=dict)

    # 1536-dimensional vector embedding
    embedding = Column(CompatibleVector(settings.EMBEDDING_DIMENSION), nullable=True)

    # PostgreSQL full-text search vector
    tsv_content = Column(CompatibleTSVector, nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    __table_args__ = (
        Index("idx_chunk_lookup", "document_id", "chunk_index"),
        Index("idx_chunk_workspace", "workspace_id"),
    )

    # Relationships
    document = relationship("Document", back_populates="chunks")
