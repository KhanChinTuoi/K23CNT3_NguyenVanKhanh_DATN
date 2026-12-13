from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import User
from app.schemas.user import UserOut
from app.api.v1.endpoints.auth import require_roles
from app.services import user_service

router = APIRouter()


class UserRoleUpdate(BaseModel):
    role_codes: List[str] = Field(min_length=1)


class UserStatusUpdate(BaseModel):
    status: str


@router.get("/users", response_model=List[UserOut])
def list_users(
    role: Optional[str] = Query(None, description="Lọc theo mã vai trò: ADMIN, STAFF, CUSTOMER"),
    status_filter: Optional[str] = Query(None, alias="status", description="ACTIVE, INACTIVE, LOCKED"),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Danh sách người dùng kèm vai trò (chỉ ADMIN)."""
    return user_service.list_users(db, role=role, status=status_filter)


@router.patch("/users/{user_id}/roles", response_model=UserOut)
def update_user_roles(
    user_id: uuid.UUID,
    body: UserRoleUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Gán lại toàn bộ vai trò của một người dùng."""
    return user_service.update_user_roles(db, user_id=user_id, role_codes=body.role_codes)


@router.patch("/users/{user_id}/status", response_model=UserOut)
def update_user_status(
    user_id: uuid.UUID,
    body: UserStatusUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Khóa / mở / vô hiệu hóa tài khoản người dùng."""
    return user_service.update_user_status(db, user_id=user_id, status=body.status)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_roles("ADMIN")),
):
    """Xóa vĩnh viễn tài khoản người dùng (chỉ ADMIN)."""
    user_service.delete_user(db, user_id=user_id, actor_id=current_admin.id)
