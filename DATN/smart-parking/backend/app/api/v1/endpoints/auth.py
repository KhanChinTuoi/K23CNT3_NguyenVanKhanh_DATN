import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from jose import JWTError, jwt

from app.db.database import get_db
from app.models.models import User, Role, UserRole
from app.schemas.user import UserCreate, UserLogin, Token, UserOut
from app.core.security import verify_password, get_password_hash, create_access_token
from app.core.config import settings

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
    existing_user = db.query(User).filter(User.email == user_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email này đã được sử dụng trên hệ thống.",
        )

    new_user = User(
        email=user_in.email,
        password_hash=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        phone_number=user_in.phone_number,
        status="ACTIVE",
    )
    db.add(new_user)
    db.flush()

    customer_role = db.query(Role).filter(Role.code == "CUSTOMER").first()
    if not customer_role:
        db.rollback()
        raise HTTPException(status_code=500, detail="Vai trò CUSTOMER chưa được cấu hình trong hệ thống.")
    user_role = UserRole(user_id=new_user.id, role_id=customer_role.id)
    db.add(user_role)

    db.commit()
    db.refresh(new_user)
    return new_user


@router.post("/login", response_model=Token)
def login(user_in: UserLogin, db: Session = Depends(get_db)):
    """
    Đăng nhập hệ thống, trả về JWT Access Token cùng thông tin User và Roles
    """
    user = db.query(User).filter(User.email == user_in.email).first()
    if not user or not verify_password(user_in.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email hoặc mật khẩu không chính xác.",
        )

    if user.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Tài khoản hiện đang ở trạng thái {user.status}, không thể đăng nhập.",
        )

    role_codes = [role.code for role in user.roles]
    access_token = create_access_token(subject=user.id, roles=role_codes)

    return Token(
        access_token=access_token,
        token_type="bearer",
        user=user,
    )
