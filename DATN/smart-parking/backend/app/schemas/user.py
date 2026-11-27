from typing import Optional, List
from datetime import datetime
import uuid
from pydantic import BaseModel


class RoleOut(BaseModel):
    id: int
    code: str
    name: str

    class Config:
        from_attributes = True


class UserBase(BaseModel):
    email: str
    full_name: str
    phone_number: Optional[str] = None


class UserCreate(UserBase):
    password: str


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(UserBase):
    id: uuid.UUID
    status: str
    roles: List[RoleOut] = []
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
