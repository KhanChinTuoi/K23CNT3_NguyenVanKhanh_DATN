"""Nghiệp vụ cấu hình hệ thống (System Settings)."""
from sqlalchemy.orm import Session

from app.models.models import SystemSettings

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


def update_settings(db: Session, values: dict) -> SystemSettings:
    """Cập nhật các trường được cung cấp (đã lọc bỏ giá trị rỗng) cho cấu hình hệ thống."""
    settings_row = get_or_create_settings(db)
    for field, value in values.items():
        setattr(settings_row, field, value)
    db.commit()
    db.refresh(settings_row)
    return settings_row
