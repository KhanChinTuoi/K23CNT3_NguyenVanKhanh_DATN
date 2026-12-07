from typing import List, Optional
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import Role, User, UserRole
from app.schemas.user import UserOut
from app.api.v1.endpoints.auth import require_roles

router = APIRouter()

VALID_ROLE_CODES = {"ADMIN", "STAFF", "CUSTOMER"}
VALID_STATUSES = {"ACTIVE", "INACTIVE", "LOCKED"}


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
    query = db.query(User)
    if role:
        query = (
            query.join(UserRole, UserRole.user_id == User.id)
            .join(Role, Role.id == UserRole.role_id)
            .filter(Role.code == role.strip().upper())
        )
    if status_filter:
        query = query.filter(User.status == status_filter.strip().upper())
    return query.order_by(User.created_at.desc()).all()


@router.patch("/users/{user_id}/roles", response_model=UserOut)
def update_user_roles(
    user_id: uuid.UUID,
    body: UserRoleUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Gán lại toàn bộ vai trò của một người dùng."""
    user = db.query(User).filter(User.id == user_id).with_for_update().first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.")
    codes = {code.strip().upper() for code in body.role_codes if code and code.strip()}
    invalid = codes - VALID_ROLE_CODES
    if invalid:
        raise HTTPException(status_code=400, detail=f"Vai trò không hợp lệ: {', '.join(sorted(invalid))}.")
    roles = db.query(Role).filter(Role.code.in_(codes)).all()
    if len(roles) != len(codes):
        raise HTTPException(status_code=400, detail="Một hoặc nhiều vai trò không tồn tại trong hệ thống.")
    db.query(UserRole).filter(UserRole.user_id == user_id).delete(synchronize_session=False)
    for role in roles:
        db.add(UserRole(user_id=user_id, role_id=role.id))
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}/status", response_model=UserOut)
def update_user_status(
    user_id: uuid.UUID,
    body: UserStatusUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Khóa / mở / vô hiệu hóa tài khoản người dùng."""
    new_status = body.status.strip().upper()
    if new_status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail="Trạng thái chỉ có thể là ACTIVE, INACTIVE hoặc LOCKED.")
    user = db.query(User).filter(User.id == user_id).with_for_update().first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.")
    user.status = new_status
    user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)
    return user
