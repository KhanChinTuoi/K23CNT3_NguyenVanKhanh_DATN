import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from jose import JWTError, jwt

from app.db.database import get_db
from app.models.models import User
from app.schemas.user import UserCreate, UserLogin, Token, UserOut
from app.core.config import settings
from app.services import auth_service

router = APIRouter()
_bearer = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    """
    Dependency: Giải mã JWT token và trả về User đang đăng nhập.
    Dùng cho tất cả các endpoint yêu cầu xác thực.
    """
    token = credentials.credentials
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except (JWTError, ValueError, TypeError):
        raise credentials_exception

    user = db.query(User).filter(User.id == uuid.UUID(user_id)).first()
    if user is None:
        raise credentials_exception
    if user.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản bị khóa hoặc không hoạt động."
        )
    return user


def require_roles(*allowed_roles: str):
    """Backend authorization guard; role claims from the token are not trusted."""
    def dependency(current_user: User = Depends(get_current_user)) -> User:
        user_roles = {role.code for role in current_user.roles}
        if not user_roles.intersection(allowed_roles):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bạn không có quyền thực hiện thao tác này.")
        return current_user
    return dependency


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    """
    Đăng ký tài khoản khách hàng mới (Mặc định gán vai trò CUSTOMER)
    """
    return auth_service.register_user(
        db,
        email=user_in.email,
        password=user_in.password,
        full_name=user_in.full_name,
        phone_number=user_in.phone_number,
    )


@router.post("/login", response_model=Token)
def login(user_in: UserLogin, db: Session = Depends(get_db)):
    """
    Đăng nhập hệ thống, trả về JWT Access Token cùng thông tin User và Roles
    """
    user = auth_service.authenticate(db, email=user_in.email, password=user_in.password)
    access_token = auth_service.create_token_for_user(user)
    return Token(access_token=access_token, token_type="bearer", user=user)
