"""Nghiệp vụ xác thực & tài khoản (Authentication)."""
from typing import Optional

from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.models import Role, User, UserRole
from app.services.exceptions import ServiceError


def register_user(
    db: Session,
    *,
    email: str,
    password: str,
    full_name: str,
    phone_number: Optional[str] = None,
) -> User:
    """Đăng ký tài khoản khách hàng mới (mặc định gán vai trò CUSTOMER)."""
    if db.query(User).filter(User.email == email).first():
        raise ServiceError(400, "Email này đã được sử dụng trên hệ thống.")

    new_user = User(
        email=email,
        password_hash=get_password_hash(password),
        full_name=full_name,
        phone_number=phone_number,
        status="ACTIVE",
    )
    db.add(new_user)
    db.flush()

    customer_role = db.query(Role).filter(Role.code == "CUSTOMER").first()
    if not customer_role:
        db.rollback()
        raise ServiceError(500, "Vai trò CUSTOMER chưa được cấu hình trong hệ thống.")

    db.add(UserRole(user_id=new_user.id, role_id=customer_role.id))
    db.commit()
    db.refresh(new_user)
    return new_user


def authenticate(db: Session, *, email: str, password: str) -> User:
    """Xác thực thông tin đăng nhập; trả về User nếu hợp lệ."""
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(password, user.password_hash):
        raise ServiceError(401, "Email hoặc mật khẩu không chính xác.")
    if user.status != "ACTIVE":
        raise ServiceError(403, f"Tài khoản hiện đang ở trạng thái {user.status}, không thể đăng nhập.")
    return user


def create_token_for_user(user: User) -> str:
    """Sinh JWT access token cho người dùng dựa trên vai trò hiện có trong CSDL."""
    role_codes = [role.code for role in user.roles]
    return create_access_token(subject=user.id, roles=role_codes)
