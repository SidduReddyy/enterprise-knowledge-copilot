from fastapi import APIRouter
from app.core.config import settings

router = APIRouter()


@router.get("/health")
def health_check():
    """System health check endpoint."""
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "environment": settings.ENVIRONMENT,
        "embedding_model": settings.OPENAI_EMBEDDING_MODEL,
        "llm_model": settings.OPENAI_MODEL_NAME,
    }
