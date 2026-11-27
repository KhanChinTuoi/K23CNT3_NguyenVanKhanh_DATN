import os
from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session

# Lấy thông tin kết nối từ biến môi trường hoặc dùng mặc định
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:postgres@localhost:5432/smart_parking"
)

# Khởi tạo Engine cho PostgreSQL
engine = create_engine(
    DATABASE_URL,
    pool_size=10,
    max_overflow=20,
    pool_pre_ping=True,  # Kiểm tra kết nối còn sống trước khi sử dụng
    echo=False           # Đổi thành True để debug SQL queries trong terminal
)

# Session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class cho các models
Base = declarative_base()

# FastAPI Dependency để inject session vào các Endpoint API
def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
