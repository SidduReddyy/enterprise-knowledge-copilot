import logging
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.core.database import engine, Base
from app.core.security import get_password_hash
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember

logger = logging.getLogger(__name__)


def init_db(db: Session) -> None:
    """Create all tables and seed initial admin user & workspace if not present."""
    # Attempt to enable pgvector extension in PostgreSQL
    try:
        with engine.connect() as conn:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
            conn.commit()
    except Exception as e:
        logger.warning(f"Could not initialize vector extension (expected if non-Postgres or no superuser): {e}")

    # Create tables
    Base.metadata.create_all(bind=engine)

    # Check if default admin exists
    admin = db.query(User).filter(User.email == "admin@enterprise.ai").first()
    if not admin:
        logger.info("Creating default admin account: admin@enterprise.ai")
        admin = User(
            email="admin@enterprise.ai",
            hashed_password=get_password_hash("AdminPass123!"),
            full_name="Enterprise Admin",
            role="admin",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)

        # Create default workspace
        workspace = Workspace(
            name="General Knowledge",
            slug="general-knowledge",
            description="Default enterprise workspace for general company documents and knowledge base.",
            owner_id=admin.id,
        )
        db.add(workspace)
        db.commit()
        db.refresh(workspace)

        # Add member record
        member = WorkspaceMember(
            workspace_id=workspace.id,
            user_id=admin.id,
            role="admin",
        )
        db.add(member)
        db.commit()
        logger.info("Default workspace initialized successfully.")
