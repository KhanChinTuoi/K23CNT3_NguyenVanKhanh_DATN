from typing import Optional, List
from datetime import datetime
import uuid
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RoleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str


class UserBase(BaseModel):
    email: str
    full_name: str
    phone_number: Optional[str] = None


class UserCreate(UserBase):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=150)
    password: str = Field(min_length=6, max_length=128)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Họ tên không được để trống.")
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Mật khẩu không được chỉ gồm khoảng trắng.")
        return value


class UserLogin(BaseModel):
    email: str
    password: str


class UserEmailUpdate(BaseModel):
    """Payload đổi email của chính tài khoản đang đăng nhập."""

    email: EmailStr


class UserNameUpdate(BaseModel):
    """Payload đổi họ tên của chính tài khoản đang đăng nhập."""

    full_name: str = Field(min_length=1, max_length=150)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Họ tên không được để trống.")
        return cleaned


class UserPasswordUpdate(BaseModel):
    """Payload đổi mật khẩu của chính tài khoản đang đăng nhập."""

    new_password: str = Field(min_length=6, max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Mật khẩu không được chỉ gồm khoảng trắng.")
        return value


class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: str
    roles: List[RoleOut] = []
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
