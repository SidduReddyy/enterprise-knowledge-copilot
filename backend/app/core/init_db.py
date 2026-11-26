import logging
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.core.database import engine, Base
from app.core.security import get_password_hash
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember

logger = logging.getLogger(__name__)


def init_db(db: Session) -> None:
    """Create all tables and seed creator admin user & workspace if not present."""
    # Attempt to enable pgvector extension in PostgreSQL
    try:
        with engine.connect() as conn:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
            conn.commit()
    except Exception as e:
        logger.warning(f"Could not initialize vector extension (expected if non-Postgres or no superuser): {e}")

    # Create tables
    Base.metadata.create_all(bind=engine)

    # 1. Primary Creator & Lead Architect Admin: Siddu Reddy
    siddu = db.query(User).filter(User.email == "siddureddy@gmail.com").first()
    if not siddu:
        logger.info("Creating primary architect account: siddureddy@gmail.com")
        siddu = User(
            email="siddureddy@gmail.com",
            hashed_password=get_password_hash("siddu@143"),
            full_name="Siddu Reddy",
            role="admin",
            is_active=True,
        )
        db.add(siddu)
        db.commit()
        db.refresh(siddu)
    else:
        # Ensure password matches requested siddu@143 and role is admin
        siddu.hashed_password = get_password_hash("siddu@143")
        siddu.full_name = "Siddu Reddy"
        siddu.role = "admin"
        db.commit()

    # 2. Check/create default workspace
    workspace = db.query(Workspace).filter(Workspace.name == "General Knowledge").first()
    if not workspace:
        workspace = Workspace(
            name="General Knowledge",
            slug="general-knowledge",
            description="Enterprise knowledge base curated by Siddu Reddy.",
            owner_id=siddu.id,
        )
        db.add(workspace)
        db.commit()
        db.refresh(workspace)

    # Ensure Siddu is workspace member with admin role
    member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == workspace.id,
        WorkspaceMember.user_id == siddu.id
    ).first()
    if not member:
        member = WorkspaceMember(
            workspace_id=workspace.id,
            user_id=siddu.id,
            role="admin",
        )
        db.add(member)
        db.commit()

    # 3. Fallback Admin Account: admin@enterprise.ai
    admin = db.query(User).filter(User.email == "admin@enterprise.ai").first()
    if not admin:
        logger.info("Creating fallback admin account: admin@enterprise.ai")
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

        admin_member = WorkspaceMember(
            workspace_id=workspace.id,
            user_id=admin.id,
            role="admin",
        )
        db.add(admin_member)
        db.commit()

    logger.info("Database initialized successfully with Siddu Reddy as primary admin.")
