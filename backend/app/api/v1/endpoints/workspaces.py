import re
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember
from app.schemas.workspace import (
    WorkspaceCreate,
    WorkspaceUpdate,
    WorkspaceResponse,
    WorkspaceMemberCreate,
    WorkspaceMemberResponse,
)
from app.api.deps import get_current_user, verify_workspace_access

router = APIRouter()


@router.get("", response_model=List[WorkspaceResponse])
def list_workspaces(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List all workspaces the authenticated user owns or is a member of."""
    if current_user.role == "admin":
        workspaces = db.query(Workspace).all()
    else:
        # Owned or joined workspaces
        member_workspace_ids = [
            m.workspace_id
            for m in db.query(WorkspaceMember).filter(WorkspaceMember.user_id == current_user.id).all()
        ]
        workspaces = (
            db.query(Workspace)
            .filter((Workspace.owner_id == current_user.id) | (Workspace.id.in_(member_workspace_ids)))
            .all()
        )
    return workspaces


@router.post("", response_model=WorkspaceResponse, status_code=status.HTTP_201_CREATED)
def create_workspace(
    ws_in: WorkspaceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new workspace with tenant isolation."""
    slug = ws_in.slug or re.sub(r"[^\w\-]", "", ws_in.name.lower().replace(" ", "-"))
    existing = db.query(Workspace).filter(Workspace.slug == slug).first()
    if existing:
        import uuid
        slug = f"{slug}-{uuid.uuid4().hex[:6]}"

    workspace = Workspace(
        name=ws_in.name,
        slug=slug,
        description=ws_in.description,
        owner_id=current_user.id,
    )
    db.add(workspace)
    db.commit()
    db.refresh(workspace)

    # Add creator as admin member
    member = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=current_user.id,
        role="admin",
    )
    db.add(member)
    db.commit()

    return workspace


@router.get("/{workspace_id}", response_model=WorkspaceResponse)
def get_workspace(
    workspace_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get single workspace metadata with security verification."""
    workspace = verify_workspace_access(workspace_id, current_user, db)
    return workspace


@router.post("/{workspace_id}/members", response_model=WorkspaceMemberResponse, status_code=status.HTTP_201_CREATED)
def add_workspace_member(
    workspace_id: str,
    member_in: WorkspaceMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Add a user as a workspace collaborator."""
    verify_workspace_access(workspace_id, current_user, db, required_role="admin")
    
    target_user = db.query(User).filter(User.id == member_in.user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user not found.")

    existing_member = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace_id, WorkspaceMember.user_id == target_user.id)
        .first()
    )
    if existing_member:
        existing_member.role = member_in.role
        db.commit()
        db.refresh(existing_member)
        return existing_member

    new_member = WorkspaceMember(
        workspace_id=workspace_id,
        user_id=target_user.id,
        role=member_in.role,
    )
    db.add(new_member)
    db.commit()
    db.refresh(new_member)
    return new_member
