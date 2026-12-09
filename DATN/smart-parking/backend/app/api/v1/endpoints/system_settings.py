from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import User
from app.schemas.system_settings import SystemSettingsOut, SystemSettingsUpdate
from app.api.v1.endpoints.auth import get_current_user, require_roles
from app.services import system_settings_service

router = APIRouter()


@router.get("/settings", response_model=SystemSettingsOut)
def get_system_settings(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """Tham số nghiệp vụ hệ thống (mọi người dùng đã đăng nhập đều đọc được)."""
    return system_settings_service.get_or_create_settings(db)


@router.patch("/settings", response_model=SystemSettingsOut)
def update_system_settings(
    body: SystemSettingsUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Cập nhật tham số nghiệp vụ hệ thống (chỉ ADMIN)."""
    values = body.model_dump(exclude_unset=True)
    return system_settings_service.update_settings(db, values)
