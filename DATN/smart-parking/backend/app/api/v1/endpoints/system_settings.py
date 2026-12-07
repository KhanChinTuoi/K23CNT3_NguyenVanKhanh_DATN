from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import SystemSettings, User
from app.schemas.system_settings import SystemSettingsOut, SystemSettingsUpdate
from app.api.v1.endpoints.auth import get_current_user, require_roles

router = APIRouter()

# Bảng cấu hình dùng chung quy ước chỉ có một bản ghi duy nhất.
SETTINGS_ROW_ID = 1


def get_or_create_settings(db: Session) -> SystemSettings:
    """Lấy bản ghi cấu hình hệ thống; tạo mặc định nếu chưa tồn tại."""
    settings_row = db.query(SystemSettings).filter(SystemSettings.id == SETTINGS_ROW_ID).first()
    if settings_row:
        return settings_row
    settings_row = SystemSettings(id=SETTINGS_ROW_ID)
    db.add(settings_row)
    db.commit()
    db.refresh(settings_row)
    return settings_row


@router.get("/settings", response_model=SystemSettingsOut)
def get_system_settings(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """Tham số nghiệp vụ hệ thống (mọi người dùng đã đăng nhập đều đọc được)."""
    return get_or_create_settings(db)


@router.patch("/settings", response_model=SystemSettingsOut)
def update_system_settings(
    body: SystemSettingsUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Cập nhật tham số nghiệp vụ hệ thống (chỉ ADMIN)."""
    settings_row = get_or_create_settings(db)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(settings_row, field, value)
    db.commit()
    db.refresh(settings_row)
    return settings_row
