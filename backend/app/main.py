import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.init_db import init_db
from app.core.logging_middleware import StructuredLoggingMiddleware
from app.api.v1.api import api_router

# Configure logging
logging.basicConfig(
    level=logging.INFO if settings.DEBUG else logging.WARNING,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("enterprise_copilot")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan context manager for startup and shutdown events."""
    logger.info("Initializing Enterprise Knowledge Copilot backend services...")
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    
    # Initialize database tables and seed baseline admin/workspace
    try:
        with SessionLocal() as db:
            init_db(db)
        logger.info("Database schema initialized and verified.")
    except Exception as e:
        logger.error(f"Database initialization warning: {e}")
        
    yield
    logger.info("Shutting down Enterprise Knowledge Copilot backend services...")


app = FastAPI(
    title=settings.PROJECT_NAME,
    description=(
        "Production-grade Enterprise Knowledge Copilot powered by FastAPI, "
        "PostgreSQL + pgvector, LangChain, LangGraph, and OpenAI."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# Structured JSON Logging & Observability Middleware
app.add_middleware(StructuredLoggingMiddleware)

# Register API routers
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/")
def root():
    return {
        "project": settings.PROJECT_NAME,
        "version": "1.0.0",
        "docs": "/docs",
        "api_v1": settings.API_V1_STR,
    }
