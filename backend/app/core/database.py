import logging
from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from app.core.config import settings

logger = logging.getLogger(__name__)

db_url = settings.DATABASE_URL

# Normalize postgresql driver prefix for SQLAlchemy 2.0
if db_url.startswith("postgresql://") and not db_url.startswith("postgresql+"):
    db_url = db_url.replace("postgresql://", "postgresql+psycopg://", 1)

connect_args = {}
if "postgresql" in db_url:
    connect_args = {"connect_timeout": 2}
elif "sqlite" in db_url:
    connect_args = {"check_same_thread": False}

try:
    engine = create_engine(
        db_url,
        echo=False,
        connect_args=connect_args,
        pool_pre_ping=True,
    )
    # Quick probe with 2 second timeout
    with engine.connect() as conn:
        pass
    logger.info(f"Connected to primary database: {db_url.split('@')[-1] if '@' in db_url else db_url}")
except Exception as e:
    logger.warning(
        f"PostgreSQL connection unavailable on port 5432: {e}. "
        "Falling back to local SQLite database ('sqlite:///./copilot_local.db') for zero-config offline execution."
    )
    db_url = "sqlite:///./copilot_local.db"
    connect_args = {"check_same_thread": False}
    engine = create_engine(
        db_url,
        echo=False,
        connect_args=connect_args,
        pool_pre_ping=True,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """Dependency that yields a managed database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
