from typing import Generic, TypeVar, Optional
from pydantic import BaseModel

T = TypeVar("T")


class APIResponse(BaseModel, Generic[T]):
    success: bool = True
    message: str = "Success"
    data: Optional[T] = None


class HealthResponse(BaseModel):
    status: str
    app_name: str
    environment: str
    database_connected: bool
    version: str = "1.0.0"
