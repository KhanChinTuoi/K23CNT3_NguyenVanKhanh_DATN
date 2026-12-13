import os
import sys
import json
import base64
import inspect
import importlib
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import psycopg2
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT
import pytest
from fastapi.testclient import TestClient
from jose import jwt as jose_jwt
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

# Thêm đường dẫn backend vào sys.path để import app
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

TEST_DB_NAME = "smart_parking_pytest"
ADMIN_DSN = "postgresql://postgres:123456@localhost:5432/postgres"
TEST_DATABASE_URL = f"postgresql+psycopg2://postgres:123456@localhost:5432/{TEST_DB_NAME}"

# Lưu lại DATABASE_URL mặc định từ .env trước khi override cho test DB cô lập
from app.core.config import settings as app_settings  # noqa: E402
ORIGINAL_DEFAULT_DATABASE_URL = app_settings.DATABASE_URL

from app.main import app  # noqa: E402
from app.db.database import get_db  # noqa: E402
from app.core.security import create_access_token, get_password_hash  # noqa: E402
from app.models.models import (  # noqa: E402
    AuditLog,
    Invoice,
    Notification,
    ParkingFloor,
    ParkingLot,
    ParkingSession,
    ParkingSlot,
    ParkingZone,
    Payment,
    PricingRule,
    Reservation,
    Role,
    User,
    UserRole,
    Vehicle,
)
from app.services.pricing_service import calculate_fee  # noqa: E402


# Engine & SessionLocal riêng cho CSDL test cô lập (đủ pool cho kiểm thử đồng thời)
test_engine = create_engine(TEST_DATABASE_URL, pool_size=20, max_overflow=20, pool_pre_ping=True)
TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def _init_isolated_test_db():
    """Khởi tạo CSDL test sạch từ schema.sql và seed_data.sql."""
    conn = psycopg2.connect(ADMIN_DSN)
    conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
    cur = conn.cursor()
    cur.execute(
        """
        SELECT pg_terminate_backend(pid)
        FROM pg_stat_activity
        WHERE datname = %s AND pid <> pg_backend_pid()
        """,
        (TEST_DB_NAME,),
    )
    cur.execute(f"DROP DATABASE IF EXISTS {TEST_DB_NAME}")
    cur.execute(f"CREATE DATABASE {TEST_DB_NAME}")
    cur.close()
    conn.close()

    tconn = psycopg2.connect(f"postgresql://postgres:123456@localhost:5432/{TEST_DB_NAME}")
    tconn.autocommit = True
    tcur = tconn.cursor()
    schema_sql = (BACKEND_DIR / "app" / "db" / "schema.sql").read_text(encoding="utf-8")
    seed_sql = (BACKEND_DIR / "app" / "db" / "seed_data.sql").read_text(encoding="utf-8")
    tcur.execute(schema_sql)
    tcur.execute(seed_sql)
    tcur.close()
    tconn.close()


def _drop_isolated_test_db():
    test_engine.dispose()
    conn = psycopg2.connect(ADMIN_DSN)
    conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
    cur = conn.cursor()
    cur.execute(
        """
        SELECT pg_terminate_backend(pid)
        FROM pg_stat_activity
        WHERE datname = %s AND pid <> pg_backend_pid()
        """,
        (TEST_DB_NAME,),
    )
    cur.execute(f"DROP DATABASE IF EXISTS {TEST_DB_NAME}")
    cur.close()
    conn.close()


@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    _init_isolated_test_db()
    yield
    _drop_isolated_test_db()


def override_get_db():
    db = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="function")
def client():
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def db():
    session = TestSessionLocal()
    try:
        yield session
    finally:
        session.close()


def _create_user_with_role(db, email: str, password: str, role_code: str, status: str = "ACTIVE") -> User:
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        existing.status = status
        existing.password_hash = get_password_hash(password)
        db.commit()
        db.refresh(existing)
        return existing

    user = User(
        email=email,
        password_hash=get_password_hash(password),
        full_name=f"Test {role_code}",
        phone_number="0909000111",
        status=status,
    )
    db.add(user)
    db.flush()
    role = db.query(Role).filter(Role.code == role_code).first()
    db.add(UserRole(user_id=user.id, role_id=role.id))
    db.commit()
    db.refresh(user)
    return user


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, f"Login failed for {email}: {res.text}"
    return res.json()["access_token"]


def _auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _create_test_slot(db, code: str, vehicle_type: str = "CAR_4_SEAT", status: str = "AVAILABLE") -> ParkingSlot:
    zone = db.query(ParkingZone).first()
    slot = ParkingSlot(
        zone_id=zone.id,
        code=code,
        vehicle_type=vehicle_type,
        status=status,
    )
    db.add(slot)
    db.commit()
    db.refresh(slot)
    return slot


def _create_test_vehicle(db, user_id: uuid.UUID, plate: str, vtype: str = "CAR_4_SEAT") -> Vehicle:
    norm = "".join(ch for ch in plate if ch.isalnum()).upper()
    v = Vehicle(
        user_id=user_id,
        plate_number=plate,
        plate_normalized=norm,
        type=vtype,
        brand_model="Test Car",
        color="Black",
    )
    db.add(v)
    db.commit()
    db.refresh(v)
    return v


# ==============================================================================
# MODULE 1: XÁC THỰC & PHÂN QUYỀN ĐA VAI TRÒ (AUTH & RBAC)
# Kỹ thuật: Phân vùng tương đương (EP), Bảng quyết định (Decision Table), Kiểm thử cấu hình
# ==============================================================================

class TestAuthAndRBAC:
    def test_tc_auth_01_login_seed_admin_with_documented_password(self, client):
        """TC-AUTH-01 (EP - Valid Partition): Đăng nhập tài khoản mẫu admin@parking.vn bằng mật khẩu tài liệu 'Admin@123'."""
        res = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@parking.vn", "password": "Admin@123"},
        )
        assert res.status_code == 200, f"Seed login failed: {res.status_code} {res.text}"
        data = res.json()
        assert data["token_type"] == "bearer"
        assert any(r["code"] == "ADMIN" for r in data["user"]["roles"])

    def test_tc_auth_02_register_new_customer_and_login(self, client):
        """TC-AUTH-02 (EP - Valid Partition): Đăng ký khách hàng mới -> HTTP 201, gán role CUSTOMER, đăng nhập thành công."""
        email = f"cust_{uuid.uuid4().hex[:8]}@example.com"
        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "password": "Password@123",
                "full_name": "Nguyen Van Test",
                "phone_number": "0911222333",
            },
        )
        assert reg_res.status_code == 201
        body = reg_res.json()
        assert body["email"] == email
        assert [r["code"] for r in body["roles"]] == ["CUSTOMER"]

        login_res = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "Password@123"},
        )
        assert login_res.status_code == 200
        assert "access_token" in login_res.json()

    def test_tc_auth_03_register_duplicate_email(self, client):
        """TC-AUTH-03 (EP - Invalid Partition): Đăng ký email đã tồn tại -> HTTP 400."""
        res = client.post(
            "/api/v1/auth/register",
            json={
                "email": "customer01@gmail.com",
                "password": "Password@123",
                "full_name": "Duplicate User",
            },
        )
        assert res.status_code == 400

    def test_tc_auth_04_register_invalid_email_and_empty_password(self, client):
        """TC-AUTH-04 (EP/BVA - Invalid Input Validation): Đăng ký email sai định dạng và mật khẩu rỗng phải bị từ chối (400/422)."""
        res = client.post(
            "/api/v1/auth/register",
            json={
                "email": "not-an-email",
                "password": "",
                "full_name": "Invalid Input User",
            },
        )
        assert res.status_code in (400, 422), (
            f"Expected validation error 400/422 for invalid email & empty password, got {res.status_code}: {res.text}"
        )

    def test_tc_auth_05_login_wrong_password(self, client, db):
        """TC-AUTH-05 (EP - Invalid Partition): Đăng nhập sai mật khẩu -> HTTP 401."""
        email = f"wrongpw_{uuid.uuid4().hex[:6]}@test.vn"
        _create_user_with_role(db, email, "Correct@123", "CUSTOMER")
        res = client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPassword"})
        assert res.status_code == 401

    def test_tc_auth_06_login_locked_account(self, client, db):
        """TC-AUTH-06 (State/EP): Tài khoản bị khóa (LOCKED) không thể đăng nhập -> HTTP 403."""
        email = f"locked_{uuid.uuid4().hex[:6]}@test.vn"
        _create_user_with_role(db, email, "Pass@123", "CUSTOMER", status="LOCKED")
        res = client.post("/api/v1/auth/login", json={"email": email, "password": "Pass@123"})
        assert res.status_code == 403

    def test_tc_auth_07_reject_missing_and_forged_jwt(self, client):
        """TC-AUTH-07 (Security/EP): Không có token hoặc token giả mạo bị từ chối (401/403)."""
        no_tok = client.get("/api/v1/vehicles")
        assert no_tok.status_code in (401, 403)

        bad_tok = client.get("/api/v1/vehicles", headers=_auth_header("invalid.jwt.token"))
        assert bad_tok.status_code == 401

    def test_tc_auth_08_rbac_customer_denied_admin_and_staff_endpoints(self, client, db):
        """TC-AUTH-08 (Decision Table RBAC): CUSTOMER bị chặn khi gọi endpoint ADMIN và STAFF -> HTTP 403."""
        email = f"cust_rbac_{uuid.uuid4().hex[:6]}@test.vn"
        _create_user_with_role(db, email, "Pass@123", "CUSTOMER")
        token = _login(client, email, "Pass@123")

        admin_res = client.get("/api/v1/reports/dashboard", headers=_auth_header(token))
        assert admin_res.status_code == 403

        staff_res = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(uuid.uuid4()), "vehicle_id": str(uuid.uuid4())},
            headers=_auth_header(token),
        )
        assert staff_res.status_code == 403

    def test_tc_auth_09_rbac_staff_allowed_sessions_denied_admin(self, client, db):
        """TC-AUTH-09 (Decision Table RBAC): STAFF truy cập được /sessions (200) nhưng bị chặn tại /users (403)."""
        email = f"staff_rbac_{uuid.uuid4().hex[:6]}@test.vn"
        _create_user_with_role(db, email, "Pass@123", "STAFF")
        token = _login(client, email, "Pass@123")

        ok_res = client.get("/api/v1/sessions", headers=_auth_header(token))
        assert ok_res.status_code == 200

        denied_res = client.get("/api/v1/users", headers=_auth_header(token))
        assert denied_res.status_code == 403

    def test_tc_auth_10_default_env_health_check_connectivity(self):
        """TC-AUTH-10 (System Config/Integration): Kiểm tra /api/v1/health dùng cấu hình .env mặc định của project."""
        # Reset override để chạy đúng cấu hình .env gốc của project
        app.dependency_overrides.clear()
        with TestClient(app) as raw_client:
            res = raw_client.get("/api/v1/health")
            assert res.status_code == 200
            data = res.json()
            assert data["database_connected"] is True, (
                f"Default .env DATABASE_URL ({ORIGINAL_DEFAULT_DATABASE_URL}) failed to connect! Response: {data}"
            )
            assert data["status"] == "healthy"


# ==============================================================================
# MODULE 2: ĐẶT CHỖ TRƯỚC & CHỐNG XUNG ĐỘT THỜI GIAN (RESERVATIONS & GIST)
# Kỹ thuật: Giá trị biên (BVA), Phân vùng tương đương (EP), Chuyển đổi trạng thái,
#           Kiểm thử ràng buộc CSDL (GiST Exclusion Constraint)
# ==============================================================================

class TestReservationsAndGiST:
    def test_tc_rsv_01_create_valid_reservation_and_deadline(self, client, db):
        """TC-RSV-01 (EP - Valid): Đặt chỗ hợp lệ -> 201, sinh mã RSV..., deadline = start_at + 15m, ô chuyển RESERVED."""
        email = f"rsv1_{uuid.uuid4().hex[:6]}@test.vn"
        user = _create_user_with_role(db, email, "Pass@123", "CUSTOMER")
        vehicle = _create_test_vehicle(db, user.id, f"30A-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"T1-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, email, "Pass@123")

        start = datetime.now(timezone.utc) + timedelta(hours=2)
        end = start + timedelta(hours=2)
        res = client.post(
            "/api/v1/reservations",
            json={
                "slot_id": str(slot.id),
                "vehicle_id": str(vehicle.id),
                "start_at": start.isoformat(),
                "end_at": end.isoformat(),
            },
            headers=_auth_header(token),
        )
        assert res.status_code == 201, res.text
        data = res.json()
        assert data["reservation_code"].startswith("RSV")
        assert data["status"] == "CONFIRMED"
        deadline = datetime.fromisoformat(data["check_in_deadline"].replace("Z", "+00:00"))
        assert abs((deadline - (start + timedelta(minutes=15))).total_seconds()) < 2

        db.refresh(slot)
        assert slot.status == "RESERVED"

    def test_tc_rsv_02_boundary_start_at_in_past(self, client, db):
        """TC-RSV-02 (BVA - Lower Bound): start_at ở quá khứ (now - 1 phút) -> HTTP 400."""
        email = f"rsv2_{uuid.uuid4().hex[:6]}@test.vn"
        user = _create_user_with_role(db, email, "Pass@123", "CUSTOMER")
        vehicle = _create_test_vehicle(db, user.id, f"30B-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"T2-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, email, "Pass@123")

        start = datetime.now(timezone.utc) - timedelta(minutes=1)
        end = start + timedelta(hours=2)
        res = client.post(
            "/api/v1/reservations",
            json={
                "slot_id": str(slot.id),
                "vehicle_id": str(vehicle.id),
                "start_at": start.isoformat(),
                "end_at": end.isoformat(),
            },
            headers=_auth_header(token),
        )
        assert res.status_code == 400

    def test_tc_rsv_03_boundary_start_at_exceeds_max_lead_hours(self, client, db):
        """TC-RSV-03 (BVA - Upper Bound): start_at > now + 24h (max_reservation_lead_hours) -> HTTP 400."""
        email = f"rsv3_{uuid.uuid4().hex[:6]}@test.vn"
        user = _create_user_with_role(db, email, "Pass@123", "CUSTOMER")
        vehicle = _create_test_vehicle(db, user.id, f"30C-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"T3-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, email, "Pass@123")

        start = datetime.now(timezone.utc) + timedelta(hours=24, minutes=5)
        end = start + timedelta(hours=2)
        res = client.post(
            "/api/v1/reservations",
            json={
                "slot_id": str(slot.id),
                "vehicle_id": str(vehicle.id),
                "start_at": start.isoformat(),
                "end_at": end.isoformat(),
            },
            headers=_auth_header(token),
        )
        assert res.status_code == 400

    def test_tc_rsv_04_boundary_end_lte_start_and_naive_datetime(self, client, db):
        """TC-RSV-04 (BVA/Validation): end_at <= start_at và datetime không múi giờ -> HTTP 422."""
        email = f"rsv4_{uuid.uuid4().hex[:6]}@test.vn"
        user = _create_user_with_role(db, email, "Pass@123", "CUSTOMER")
        vehicle = _create_test_vehicle(db, user.id, f"30D-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"T4-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, email, "Pass@123")

        start = datetime.now(timezone.utc) + timedelta(hours=2)
        res_equal = client.post(
            "/api/v1/reservations",
            json={
                "slot_id": str(slot.id),
                "vehicle_id": str(vehicle.id),
                "start_at": start.isoformat(),
                "end_at": start.isoformat(),
            },
            headers=_auth_header(token),
        )
        assert res_equal.status_code == 422

        res_naive = client.post(
            "/api/v1/reservations",
            json={
                "slot_id": str(slot.id),
                "vehicle_id": str(vehicle.id),
                "start_at": "2026-12-08T10:00:00",
                "end_at": "2026-12-08T12:00:00",
            },
            headers=_auth_header(token),
        )
        assert res_naive.status_code == 422

    def test_tc_rsv_05_maintenance_slot_and_vehicle_type_mismatch(self, client, db):
        """TC-RSV-05 (EP - Invalid): Đặt ô MAINTENANCE hoặc sai loại xe (MOTORBIKE vào CAR_4_SEAT) -> HTTP 400."""
        email = f"rsv5_{uuid.uuid4().hex[:6]}@test.vn"
        user = _create_user_with_role(db, email, "Pass@123", "CUSTOMER")
        moto = _create_test_vehicle(db, user.id, f"29M-{uuid.uuid4().hex[:5]}", "MOTORBIKE")
        car = _create_test_vehicle(db, user.id, f"30M-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        maint_slot = _create_test_slot(db, f"T5M-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT", status="MAINTENANCE")
        car_slot = _create_test_slot(db, f"T5C-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT", status="AVAILABLE")
        token = _login(client, email, "Pass@123")

        start = datetime.now(timezone.utc) + timedelta(hours=2)
        end = start + timedelta(hours=2)

        res_maint = client.post(
            "/api/v1/reservations",
            json={"slot_id": str(maint_slot.id), "vehicle_id": str(car.id), "start_at": start.isoformat(), "end_at": end.isoformat()},
            headers=_auth_header(token),
        )
        assert res_maint.status_code == 400

        res_mismatch = client.post(
            "/api/v1/reservations",
            json={"slot_id": str(car_slot.id), "vehicle_id": str(moto.id), "start_at": start.isoformat(), "end_at": end.isoformat()},
            headers=_auth_header(token),
        )
        assert res_mismatch.status_code == 400

    def test_tc_rsv_06_overlapping_time_same_slot_rejected(self, client, db):
        """TC-RSV-06 (Conflict Testing): Hai khách đặt chồng lấn khung giờ trên cùng 1 ô -> HTTP 409."""
        u1 = _create_user_with_role(db, f"rsv6a_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        u2 = _create_user_with_role(db, f"rsv6b_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v1 = _create_test_vehicle(db, u1.id, f"30F-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        v2 = _create_test_vehicle(db, u2.id, f"30G-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"T6-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")

        t1 = _login(client, u1.email, "Pass@123")
        t2 = _login(client, u2.email, "Pass@123")

        s1 = datetime.now(timezone.utc) + timedelta(hours=2)
        e1 = s1 + timedelta(hours=3)
        res1 = client.post(
            "/api/v1/reservations",
            json={"slot_id": str(slot.id), "vehicle_id": str(v1.id), "start_at": s1.isoformat(), "end_at": e1.isoformat()},
            headers=_auth_header(t1),
        )
        assert res1.status_code == 201

        # Khung giờ giao nhau: [s1 + 1h, e1 + 1h]
        res2 = client.post(
            "/api/v1/reservations",
            json={
                "slot_id": str(slot.id),
                "vehicle_id": str(v2.id),
                "start_at": (s1 + timedelta(hours=1)).isoformat(),
                "end_at": (e1 + timedelta(hours=1)).isoformat(),
            },
            headers=_auth_header(t2),
        )
        assert res2.status_code == 409

    def test_tc_rsv_07_adjacent_non_overlapping_reservations_allowed(self, client, db):
        """TC-RSV-07 (BVA - Touching Intervals): Đặt chỗ liền kề [2h, 4h] và [4h, 6h] cùng ô không xung đột -> HTTP 201 cả hai."""
        u1 = _create_user_with_role(db, f"rsv7a_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        u2 = _create_user_with_role(db, f"rsv7b_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v1 = _create_test_vehicle(db, u1.id, f"30H-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        v2 = _create_test_vehicle(db, u2.id, f"30K-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"T7-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")

        t1 = _login(client, u1.email, "Pass@123")
        t2 = _login(client, u2.email, "Pass@123")

        s1 = datetime.now(timezone.utc) + timedelta(hours=2)
        e1 = s1 + timedelta(hours=2)
        res1 = client.post(
            "/api/v1/reservations",
            json={"slot_id": str(slot.id), "vehicle_id": str(v1.id), "start_at": s1.isoformat(), "end_at": e1.isoformat()},
            headers=_auth_header(t1),
        )
        assert res1.status_code == 201

        res2 = client.post(
            "/api/v1/reservations",
            json={"slot_id": str(slot.id), "vehicle_id": str(v2.id), "start_at": e1.isoformat(), "end_at": (e1 + timedelta(hours=2)).isoformat()},
            headers=_auth_header(t2),
        )
        assert res2.status_code == 201

    def test_tc_rsv_08_db_gist_exclusion_constraint_enforced(self, db):
        """TC-RSV-08 (DB Constraint Testing): Kiểm chứng trực tiếp PostgreSQL GiST Exclusion Constraint chặn insert chồng lấn khi bypass API."""
        u1 = _create_user_with_role(db, f"gist1_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        u2 = _create_user_with_role(db, f"gist2_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v1 = _create_test_vehicle(db, u1.id, f"30L-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        v2 = _create_test_vehicle(db, u2.id, f"30N-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"T8-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")

        s = datetime.now(timezone.utc) + timedelta(hours=3)
        e = s + timedelta(hours=2)

        r1 = Reservation(
            reservation_code=f"RSV-{uuid.uuid4().hex[:6]}",
            user_id=u1.id, vehicle_id=v1.id, slot_id=slot.id,
            start_at=s, end_at=e, status="CONFIRMED",
        )
        db.add(r1)
        db.commit()

        r2 = Reservation(
            reservation_code=f"RSV-{uuid.uuid4().hex[:6]}",
            user_id=u2.id, vehicle_id=v2.id, slot_id=slot.id,
            start_at=s + timedelta(minutes=30), end_at=e + timedelta(minutes=30), status="CONFIRMED",
        )
        db.add(r2)
        with pytest.raises(IntegrityError) as exc_info:
            db.commit()
        db.rollback()
        assert "exclude_overlapping_reservations" in str(exc_info.value)

    def test_tc_rsv_09_one_vehicle_cannot_hold_two_active_reservations(self, client, db):
        """TC-RSV-09 (Business Rule): 1 phương tiện chỉ có tối đa 1 đặt chỗ CONFIRMED cùng lúc -> HTTP 409."""
        u = _create_user_with_role(db, f"rsv9_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, u.id, f"30P-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot1 = _create_test_slot(db, f"T9A-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        slot2 = _create_test_slot(db, f"T9B-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, u.email, "Pass@123")

        s1 = datetime.now(timezone.utc) + timedelta(hours=2)
        res1 = client.post(
            "/api/v1/reservations",
            json={"slot_id": str(slot1.id), "vehicle_id": str(v.id), "start_at": s1.isoformat(), "end_at": (s1 + timedelta(hours=1)).isoformat()},
            headers=_auth_header(token),
        )
        assert res1.status_code == 201

        res2 = client.post(
            "/api/v1/reservations",
            json={"slot_id": str(slot2.id), "vehicle_id": str(v.id), "start_at": (s1 + timedelta(hours=3)).isoformat(), "end_at": (s1 + timedelta(hours=4)).isoformat()},
            headers=_auth_header(token),
        )
        assert res2.status_code == 409

    def test_tc_rsv_10_cancel_and_auto_expire_state_transitions(self, client, db):
        """TC-RSV-10 (State Transition): CONFIRMED -> CANCELLED giải phóng ô; hủy lại -> 400; quá check_in_deadline -> EXPIRED."""
        u = _create_user_with_role(db, f"rsv10_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, u.id, f"30S-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"T10-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, u.email, "Pass@123")

        s1 = datetime.now(timezone.utc) + timedelta(hours=2)
        r = client.post(
            "/api/v1/reservations",
            json={"slot_id": str(slot.id), "vehicle_id": str(v.id), "start_at": s1.isoformat(), "end_at": (s1 + timedelta(hours=2)).isoformat()},
            headers=_auth_header(token),
        )
        assert r.status_code == 201
        r_id = r.json()["id"]

        # Hủy đặt chỗ -> CANCELLED & slot AVAILABLE
        del1 = client.delete(f"/api/v1/reservations/{r_id}", headers=_auth_header(token))
        assert del1.status_code == 200
        assert del1.json()["status"] == "CANCELLED"
        db.refresh(slot)
        assert slot.status == "AVAILABLE"

        # Hủy lại lần 2 -> 400
        del2 = client.delete(f"/api/v1/reservations/{r_id}", headers=_auth_header(token))
        assert del2.status_code == 400

        # Tạo đặt chỗ đã quá check_in_deadline trực tiếp để kiểm tra auto-expire
        past_start = datetime.now(timezone.utc) - timedelta(minutes=30)
        stale = Reservation(
            reservation_code=f"RSV-EX-{uuid.uuid4().hex[:5]}",
            user_id=u.id, vehicle_id=v.id, slot_id=slot.id,
            start_at=past_start,
            end_at=past_start + timedelta(hours=2),
            check_in_deadline=past_start + timedelta(minutes=15),
            status="CONFIRMED",
        )
        slot.status = "RESERVED"
        db.add(stale)
        db.commit()

        list_res = client.get("/api/v1/reservations", headers=_auth_header(token))
        assert list_res.status_code == 200
        matched = [item for item in list_res.json() if item["id"] == str(stale.id)]
        assert matched[0]["status"] == "EXPIRED"
        db.refresh(slot)
        assert slot.status == "AVAILABLE"


# ==============================================================================
# MODULE 3: VẬN HÀNH CỔNG VÀO/RA, TÍNH PHÍ TỰ ĐỘNG & THANH TOÁN
# Kỹ thuật: State Transition, E2E Flow, White-box Branch Coverage + BVA (calculate_fee),
#           Decision Table (Discount & Payment)
# ==============================================================================

class TestSessionsPricingAndPayment:
    def test_tc_ses_01_walk_in_check_in_success(self, client, db):
        """TC-SES-01 (State Transition): Staff check-in vãng lai vào ô AVAILABLE -> 201, session OPEN, ô OCCUPIED."""
        staff = _create_user_with_role(db, f"st1_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cu1_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"30T-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"S1-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, staff.email, "Pass@123")

        res = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(slot.id), "vehicle_id": str(v.id)},
            headers=_auth_header(token),
        )
        assert res.status_code == 201, res.text
        data = res.json()
        assert data["status"] == "OPEN"
        assert data["session_code"].startswith("SES")
        db.refresh(slot)
        assert slot.status == "OCCUPIED"

    def test_tc_ses_02_walk_in_blocked_on_reserved_slot_and_duplicate_open_session(self, client, db):
        """TC-SES-02 (Conflict): Check-in vãng lai vào ô RESERVED -> 409; xe đang có session OPEN -> 409."""
        staff = _create_user_with_role(db, f"st2_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cu2_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"30U-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        reserved_slot = _create_test_slot(db, f"S2R-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT", status="RESERVED")
        avail_slot1 = _create_test_slot(db, f"S2A-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT", status="AVAILABLE")
        avail_slot2 = _create_test_slot(db, f"S2B-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT", status="AVAILABLE")
        token = _login(client, staff.email, "Pass@123")

        res_rsv = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(reserved_slot.id), "vehicle_id": str(v.id)},
            headers=_auth_header(token),
        )
        assert res_rsv.status_code == 409

        ok = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(avail_slot1.id), "vehicle_id": str(v.id)},
            headers=_auth_header(token),
        )
        assert ok.status_code == 201

        dup = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(avail_slot2.id), "vehicle_id": str(v.id)},
            headers=_auth_header(token),
        )
        assert dup.status_code == 409

    def test_tc_ses_03_reservation_check_in_time_window(self, client, db):
        """TC-SES-03 (BVA/State): Check-in theo đặt chỗ quá sớm -> 400; trong khung giờ -> 201 & reservation CHECKED_IN."""
        staff = _create_user_with_role(db, f"st3_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cu3_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"30V-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"S3-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT", status="RESERVED")
        token = _login(client, staff.email, "Pass@123")

        now = datetime.now(timezone.utc)
        early_rsv = Reservation(
            reservation_code=f"RSV-E-{uuid.uuid4().hex[:5]}",
            user_id=cust.id, vehicle_id=v.id, slot_id=slot.id,
            start_at=now + timedelta(minutes=30),
            end_at=now + timedelta(hours=2),
            check_in_deadline=now + timedelta(minutes=45),
            status="CONFIRMED",
        )
        db.add(early_rsv)
        db.commit()

        # Quá sớm -> 400
        res_early = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(slot.id), "vehicle_id": str(v.id), "reservation_id": str(early_rsv.id)},
            headers=_auth_header(token),
        )
        assert res_early.status_code == 400

        # Điều chỉnh start_at về hiện tại (hợp lệ trong cửa sổ ân hạn)
        early_rsv.start_at = now - timedelta(minutes=5)
        early_rsv.check_in_deadline = now + timedelta(minutes=10)
        db.commit()

        res_ok = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(slot.id), "vehicle_id": str(v.id), "reservation_id": str(early_rsv.id)},
            headers=_auth_header(token),
        )
        assert res_ok.status_code == 201
        db.refresh(early_rsv)
        assert early_rsv.status == "CHECKED_IN"

    def test_tc_fee_01_grace_period_zero_fee_closes_immediately(self, client, db):
        """TC-FEE-01 (BVA): Đỗ trong thời gian ân hạn (<= 15 phút) -> phí 0.00, hóa đơn PAID, session CLOSED, ô AVAILABLE."""
        staff = _create_user_with_role(db, f"st4_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cu4_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"30X-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"F1-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, staff.email, "Pass@123")

        ci = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(slot.id), "vehicle_id": str(v.id)},
            headers=_auth_header(token),
        )
        assert ci.status_code == 201
        sid = ci.json()["id"]

        # Giả lập đỗ đúng 15 phút (biên ân hạn)
        sess = db.query(ParkingSession).filter(ParkingSession.id == uuid.UUID(sid)).first()
        sess.entry_at = datetime.now(timezone.utc) - timedelta(minutes=15)
        db.commit()

        co = client.post(f"/api/v1/sessions/{sid}/check-out", headers=_auth_header(token))
        assert co.status_code == 200
        inv = co.json()
        assert Decimal(str(inv["total_amount"])) == Decimal("0.00")
        assert inv["status"] == "PAID"

        db.refresh(sess)
        db.refresh(slot)
        assert sess.status == "CLOSED"
        assert slot.status == "AVAILABLE"

    def test_tc_fee_02_hourly_boundary_rounding(self, client, db):
        """TC-FEE-02 (BVA + White-box HOURLY): 16 phút -> 1h (20k), 60 phút -> 1h (20k), 61 phút -> 2h (40k)."""
        rule = db.query(PricingRule).filter(PricingRule.vehicle_type == "CAR_4_SEAT").first()
        assert calculate_fee(rule, 15) == Decimal("0.00")
        assert calculate_fee(rule, 16) == Decimal("20000.00")
        assert calculate_fee(rule, 60) == Decimal("20000.00")
        assert calculate_fee(rule, 61) == Decimal("40000.00")

    def test_tc_fee_03_whitebox_block_and_daily_and_daily_cap(self, db):
        """TC-FEE-03 (White-box Branch Coverage): Phủ nhánh BLOCK, DAILY và giá trần max_fee_per_day."""
        block_rule = PricingRule(
            parking_lot_id=uuid.uuid4(),
            name="Block 30m",
            vehicle_type="CAR_4_SEAT",
            calculation_type="BLOCK",
            rate=Decimal("10000.00"),
            block_minutes=30,
            grace_period_minutes=10,
            min_fee=Decimal("10000.00"),
            max_fee_per_day=Decimal("50000.00"),
            effective_from=datetime.now(timezone.utc),
        )
        assert calculate_fee(block_rule, 45) == Decimal("20000.00")
        assert calculate_fee(block_rule, 300) == Decimal("50000.00")  # Bị chặn trần ngày

        daily_rule = PricingRule(
            parking_lot_id=uuid.uuid4(),
            name="Daily",
            vehicle_type="CAR_4_SEAT",
            calculation_type="DAILY",
            rate=Decimal("120000.00"),
            block_minutes=60,
            grace_period_minutes=15,
            min_fee=Decimal("50000.00"),
            max_fee_per_day=None,
            effective_from=datetime.now(timezone.utc),
        )
        assert calculate_fee(daily_rule, 1440) == Decimal("120000.00")
        assert calculate_fee(daily_rule, 1441) == Decimal("240000.00")

    def test_tc_fee_04_car_7_seat_seed_pricing_consistency(self, client, db):
        """TC-FEE-04 (Seed Data & Business Consistency): Xe 7 chỗ đỗ 1 giờ theo bảng giá seed (rate=25,000, min=25,000) phải tính >= 25,000."""
        staff = _create_user_with_role(db, f"st5_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cu5_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"30Y-{uuid.uuid4().hex[:5]}", "CAR_7_SEAT")
        slot = _create_test_slot(db, f"F4-{uuid.uuid4().hex[:4]}", "CAR_7_SEAT")
        token = _login(client, staff.email, "Pass@123")

        ci = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(slot.id), "vehicle_id": str(v.id)},
            headers=_auth_header(token),
        )
        assert ci.status_code == 201
        sid = ci.json()["id"]

        sess = db.query(ParkingSession).filter(ParkingSession.id == uuid.UUID(sid)).first()
        sess.entry_at = datetime.now(timezone.utc) - timedelta(minutes=60)
        db.commit()

        co = client.post(f"/api/v1/sessions/{sid}/check-out", headers=_auth_header(token))
        assert co.status_code == 200
        inv = co.json()
        assert Decimal(str(inv["total_amount"])) == Decimal("25000.00"), (
            f"Expected 25000.00 for 1h CAR_7_SEAT (rate=25000, min_fee=25000), got {inv['total_amount']} "
            f"(snapshot: {inv['pricing_snapshot']})"
        )

    def test_tc_fee_05_pricing_snapshot_immutability_after_rule_change(self, client, db):
        """TC-FEE-05 (Data Integrity): Hóa đơn đã xuất giữ nguyên pricing_snapshot và total_amount khi Admin đổi giá sau đó."""
        staff = _create_user_with_role(db, f"st6_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cu6_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"29Z-{uuid.uuid4().hex[:5]}", "MOTORBIKE")
        slot = _create_test_slot(db, f"F5-{uuid.uuid4().hex[:4]}", "MOTORBIKE")
        token = _login(client, staff.email, "Pass@123")

        ci = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(slot.id), "vehicle_id": str(v.id)},
            headers=_auth_header(token),
        )
        sid = ci.json()["id"]
        sess = db.query(ParkingSession).filter(ParkingSession.id == uuid.UUID(sid)).first()
        sess.entry_at = datetime.now(timezone.utc) - timedelta(minutes=70)  # 2 giờ xe máy = 10,000
        db.commit()

        co = client.post(f"/api/v1/sessions/{sid}/check-out", headers=_auth_header(token))
        assert co.status_code == 200
        inv_id = co.json()["id"]
        assert Decimal(str(co.json()["total_amount"])) == Decimal("10000.00")

        # Đổi giá xe máy lên 99,000 VND
        moto_rule = db.query(PricingRule).filter(PricingRule.vehicle_type == "MOTORBIKE").first()
        old_rate = moto_rule.rate
        moto_rule.rate = Decimal("99000.00")
        db.commit()

        inv_after = client.get(f"/api/v1/invoices/{inv_id}", headers=_auth_header(token))
        assert inv_after.status_code == 200
        assert Decimal(str(inv_after.json()["total_amount"])) == Decimal("10000.00")
        assert Decimal(inv_after.json()["pricing_snapshot"]["rate"]) == Decimal("5000.00")

        # Khôi phục giá gốc
        moto_rule.rate = old_rate
        db.commit()

    def test_tc_pay_01_discount_validation_and_audit_log(self, client, db):
        """TC-PAY-01 (BVA + Audit): Giảm giá vượt subtotal -> 400; giảm giá hợp lệ -> cập nhật total_amount & ghi AuditLog."""
        staff = _create_user_with_role(db, f"st7_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cu7_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"30W-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"P1-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, staff.email, "Pass@123")

        ci = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(slot.id), "vehicle_id": str(v.id)},
            headers=_auth_header(token),
        )
        sid = ci.json()["id"]
        sess = db.query(ParkingSession).filter(ParkingSession.id == uuid.UUID(sid)).first()
        sess.entry_at = datetime.now(timezone.utc) - timedelta(minutes=90)  # 2h = 40,000
        db.commit()

        co = client.post(f"/api/v1/sessions/{sid}/check-out", headers=_auth_header(token))
        inv_id = co.json()["id"]

        bad_disc = client.post(
            f"/api/v1/invoices/{inv_id}/discount",
            json={"discount_amount": "50000.00", "reason": "Quá tiền gốc"},
            headers=_auth_header(token),
        )
        assert bad_disc.status_code == 400

        ok_disc = client.post(
            f"/api/v1/invoices/{inv_id}/discount",
            json={"discount_amount": "15000.00", "reason": "Voucher đối tác"},
            headers=_auth_header(token),
        )
        assert ok_disc.status_code == 200
        assert Decimal(str(ok_disc.json()["total_amount"])) == Decimal("25000.00")

        audit = db.query(AuditLog).filter(AuditLog.entity_id == inv_id).first()
        assert audit is not None
        assert audit.action == "ÁP_DỤNG_GIẢM_GIÁ"

    def test_tc_pay_02_payment_failure_keeps_invoice_unpaid_and_slot_occupied(self, client, db):
        """TC-PAY-02 (Decision Table - Payment Fail): MOCK_FAIL -> Payment FAILED, hóa đơn giữ UNPAID, ô giữ OCCUPIED."""
        staff = _create_user_with_role(db, f"st8_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cu8_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"30Q-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"P2-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        token = _login(client, staff.email, "Pass@123")

        ci = client.post("/api/v1/sessions/check-in", json={"slot_id": str(slot.id), "vehicle_id": str(v.id)}, headers=_auth_header(token))
        sid = ci.json()["id"]
        sess = db.query(ParkingSession).filter(ParkingSession.id == uuid.UUID(sid)).first()
        sess.entry_at = datetime.now(timezone.utc) - timedelta(minutes=30)
        db.commit()

        co = client.post(f"/api/v1/sessions/{sid}/check-out", headers=_auth_header(token))
        inv_id = co.json()["id"]

        pay_fail = client.post(
            f"/api/v1/invoices/{inv_id}/pay",
            json={"payment_method": "MOCK_FAIL"},
            headers=_auth_header(token),
        )
        assert pay_fail.status_code == 200
        assert pay_fail.json()["status"] == "FAILED"

        inv_db = db.query(Invoice).filter(Invoice.id == uuid.UUID(inv_id)).first()
        db.refresh(slot)
        assert inv_db.status == "UNPAID"
        assert slot.status == "OCCUPIED"

    def test_tc_pay_03_payment_success_closes_session_releases_slot_and_prevents_double_pay(self, client, db):
        """TC-PAY-03 (E2E & Idempotency): Thanh toán MOCK_QR -> PAID, session CLOSED, ô AVAILABLE, tạo RECEIPT; trả lại lần 2 -> 400."""
        staff = _create_user_with_role(db, f"st9_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cu9_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"30R-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"P3-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        staff_token = _login(client, staff.email, "Pass@123")
        cust_token = _login(client, cust.email, "Pass@123")

        ci = client.post("/api/v1/sessions/check-in", json={"slot_id": str(slot.id), "vehicle_id": str(v.id)}, headers=_auth_header(staff_token))
        sid = ci.json()["id"]
        sess = db.query(ParkingSession).filter(ParkingSession.id == uuid.UUID(sid)).first()
        sess.entry_at = datetime.now(timezone.utc) - timedelta(minutes=120)
        db.commit()

        co = client.post(f"/api/v1/sessions/{sid}/check-out", headers=_auth_header(staff_token))
        inv_id = co.json()["id"]

        pay_ok = client.post(
            f"/api/v1/invoices/{inv_id}/pay",
            json={"payment_method": "MOCK_QR"},
            headers=_auth_header(cust_token),
        )
        assert pay_ok.status_code == 200
        assert pay_ok.json()["status"] == "SUCCESS"
        assert pay_ok.json()["transaction_ref"].startswith("TXN")

        db.refresh(sess)
        db.refresh(slot)
        assert sess.status == "CLOSED"
        assert slot.status == "AVAILABLE"

        notif = db.query(Notification).filter(Notification.user_id == cust.id, Notification.type == "RECEIPT").first()
        assert notif is not None

        # Thanh toán lần 2 -> 400 (chống thanh toán trùng)
        pay_dup = client.post(
            f"/api/v1/invoices/{inv_id}/pay",
            json={"payment_method": "CASH"},
            headers=_auth_header(staff_token),
        )
        assert pay_dup.status_code == 400

    def test_tc_fee_06_pricing_rule_rejects_inconsistent_max_fee_per_day(self, client, db):
        """TC-FEE-06 (Boundary/Validation): Không cho tạo hoặc cập nhật biểu giá có max_fee_per_day < min_fee hoặc < rate."""
        admin = _create_user_with_role(db, f"adm_fee_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "ADMIN")
        admin_token = _login(client, admin.email, "Pass@123")
        lot = db.query(ParkingLot).first()

        bad_create = client.post(
            "/api/v1/pricing-rules",
            json={
                "parking_lot_id": str(lot.id),
                "name": "Rule Loi Tran Ngay",
                "vehicle_type": "CAR_7_SEAT",
                "calculation_type": "HOURLY",
                "rate": "25000.00",
                "min_fee": "25000.00",
                "max_fee_per_day": "20000.00",
            },
            headers=_auth_header(admin_token),
        )
        assert bad_create.status_code == 422

        # Tạo rule hợp lệ rồi cập nhật sai -> 400
        good_create = client.post(
            "/api/v1/pricing-rules",
            json={
                "parking_lot_id": str(lot.id),
                "name": "Rule Hop Le Tam",
                "vehicle_type": "CAR_7_SEAT",
                "calculation_type": "HOURLY",
                "rate": "25000.00",
                "min_fee": "25000.00",
                "max_fee_per_day": "200000.00",
                "is_active": False,
            },
            headers=_auth_header(admin_token),
        )
        assert good_create.status_code == 201
        rule_id = good_create.json()["id"]

        bad_patch = client.patch(
            f"/api/v1/pricing-rules/{rule_id}",
            json={"max_fee_per_day": "15000.00"},
            headers=_auth_header(admin_token),
        )
        assert bad_patch.status_code == 400

        # Dọn dẹp rule test
        client.delete(f"/api/v1/pricing-rules/{rule_id}", headers=_auth_header(admin_token))


# ==============================================================================
# MODULE 4: KIỂM THỬ ĐỒNG THỜI (CONCURRENCY & RACE CONDITION TESTING)
# Kỹ thuật: Multi-threaded Barrier Race Testing + Row-level Locking + GiST
# ==============================================================================

class TestConcurrencyAndRaceConditions:
    def test_tc_conc_01_concurrent_overlapping_reservations_only_one_wins(self, client, db):
        """TC-CONC-01 (Concurrency): 5 luồng đặt trùng cùng 1 ô & khung giờ -> chỉ 1 thành công (201), 4 bị chặn (409)."""
        slot = _create_test_slot(db, f"CC1-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        tokens_and_vehicles = []
        for idx in range(5):
            u = _create_user_with_role(db, f"cc1_{idx}_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "CUSTOMER")
            v = _create_test_vehicle(db, u.id, f"30C{idx}-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
            tok = _login(client, u.email, "Pass@123")
            tokens_and_vehicles.append((tok, str(v.id)))

        start = (datetime.now(timezone.utc) + timedelta(hours=3)).isoformat()
        end = (datetime.now(timezone.utc) + timedelta(hours=5)).isoformat()
        barrier = threading.Barrier(5)

        def worker(pair):
            tok, vid = pair
            barrier.wait(timeout=10)
            with TestClient(app) as local_client:
                resp = local_client.post(
                    "/api/v1/reservations",
                    json={"slot_id": str(slot.id), "vehicle_id": vid, "start_at": start, "end_at": end},
                    headers=_auth_header(tok),
                )
                return resp.status_code

        with ThreadPoolExecutor(max_workers=5) as pool:
            statuses = list(pool.map(worker, tokens_and_vehicles))

        assert statuses.count(201) == 1, f"Expected exactly 1 reservation winner, got statuses: {statuses}"
        assert statuses.count(409) == 4, f"Expected 4 conflicts (409), got statuses: {statuses}"

        active_count = db.query(Reservation).filter(
            Reservation.slot_id == slot.id, Reservation.status == "CONFIRMED"
        ).count()
        assert active_count == 1

    def test_tc_conc_02_concurrent_walkin_checkin_same_slot_only_one_wins(self, client, db):
        """TC-CONC-02 (Concurrency): 5 luồng check-in walk-in đồng thời vào cùng 1 ô -> chỉ 1 thành công (201), 4 bị từ chối."""
        staff = _create_user_with_role(db, f"cc2_st_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "STAFF")
        staff_token = _login(client, staff.email, "Pass@123")
        cust = _create_user_with_role(db, f"cc2_cu_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "CUSTOMER")
        slot = _create_test_slot(db, f"CC2-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        vehicle_ids = [
            str(_create_test_vehicle(db, cust.id, f"30D{idx}-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT").id)
            for idx in range(5)
        ]

        barrier = threading.Barrier(5)

        def worker(vid):
            barrier.wait(timeout=10)
            with TestClient(app) as local_client:
                resp = local_client.post(
                    "/api/v1/sessions/check-in",
                    json={"slot_id": str(slot.id), "vehicle_id": vid},
                    headers=_auth_header(staff_token),
                )
                return resp.status_code

        with ThreadPoolExecutor(max_workers=5) as pool:
            statuses = list(pool.map(worker, vehicle_ids))

        assert statuses.count(201) == 1, f"Expected exactly 1 check-in winner, got: {statuses}"
        assert all(code in (400, 409) for code in statuses if code != 201), f"Unexpected status codes: {statuses}"

        open_sessions = db.query(ParkingSession).filter(
            ParkingSession.slot_id == slot.id, ParkingSession.status == "OPEN"
        ).count()
        assert open_sessions == 1

    def test_tc_conc_03_concurrent_payment_same_invoice_only_one_succeeds(self, client, db):
        """TC-CONC-03 (Concurrency): 5 luồng thanh toán đồng thời cùng 1 hóa đơn -> chỉ 1 giao dịch SUCCESS, 4 bị chặn (400)."""
        staff = _create_user_with_role(db, f"cc3_st_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "STAFF")
        cust = _create_user_with_role(db, f"cc3_cu_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "CUSTOMER")
        v = _create_test_vehicle(db, cust.id, f"30E-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot = _create_test_slot(db, f"CC3-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        staff_token = _login(client, staff.email, "Pass@123")
        cust_token = _login(client, cust.email, "Pass@123")

        ci = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(slot.id), "vehicle_id": str(v.id)},
            headers=_auth_header(staff_token),
        )
        assert ci.status_code == 201
        sid = ci.json()["id"]
        sess = db.query(ParkingSession).filter(ParkingSession.id == uuid.UUID(sid)).first()
        sess.entry_at = datetime.now(timezone.utc) - timedelta(minutes=65)
        db.commit()

        co = client.post(f"/api/v1/sessions/{sid}/check-out", headers=_auth_header(staff_token))
        assert co.status_code == 200
        inv_id = co.json()["id"]

        barrier = threading.Barrier(5)

        def pay_worker(_idx):
            barrier.wait(timeout=10)
            with TestClient(app) as local_client:
                resp = local_client.post(
                    f"/api/v1/invoices/{inv_id}/pay",
                    json={"payment_method": "MOCK_QR"},
                    headers=_auth_header(cust_token),
                )
                return resp.status_code

        with ThreadPoolExecutor(max_workers=5) as pool:
            statuses = list(pool.map(pay_worker, range(5)))

        assert statuses.count(200) == 1, f"Expected exactly 1 payment to succeed, got: {statuses}"
        assert statuses.count(400) == 4, f"Expected 4 duplicate-pay rejections (400), got: {statuses}"

        success_payments = db.query(Payment).filter(
            Payment.invoice_id == uuid.UUID(inv_id), Payment.status == "SUCCESS"
        ).count()
        assert success_payments == 1


# ==============================================================================
# MODULE 5: KIỂM THỬ BẢO MẬT JWT & PHÂN QUYỀN NÂNG CAO (SECURITY & RBAC)
# Kỹ thuật: Security / Penetration Testing (Token Tampering, Expiry, Stale Claims, IDOR)
# ==============================================================================

class TestJWTSecurityAndAccessControl:
    def test_tc_sec_01_expired_jwt_rejected(self, client, db):
        """TC-SEC-01 (JWT Security): JWT đã hết hạn (exp trong quá khứ) bị từ chối với HTTP 401."""
        u = _create_user_with_role(db, f"sec1_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        expired_token = create_access_token(
            subject=u.id, roles=["CUSTOMER"], expires_delta=timedelta(minutes=-5)
        )
        res = client.get("/api/v1/vehicles", headers=_auth_header(expired_token))
        assert res.status_code == 401

    def test_tc_sec_02_tampered_payload_wrong_secret_and_alg_none_rejected(self, client, db):
        """TC-SEC-02 (JWT Security): Token ký sai secret, sửa payload nâng quyền, hoặc alg='none' đều bị từ chối (401)."""
        u = _create_user_with_role(db, f"sec2_{uuid.uuid4().hex[:6]}@test.vn", "Pass@123", "CUSTOMER")
        valid_token = _login(client, u.email, "Pass@123")

        # 1. Ký bằng secret sai nhưng claim ADMIN
        wrong_secret_tok = jose_jwt.encode(
            {"sub": str(u.id), "roles": ["ADMIN"], "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
            "wrong-secret-key",
            algorithm="HS256",
        )
        assert client.get("/api/v1/reports/dashboard", headers=_auth_header(wrong_secret_tok)).status_code == 401

        # 2. Giả mạo alg="none" không chữ ký
        header_b64 = base64.urlsafe_b64encode(json.dumps({"alg": "none", "typ": "JWT"}).encode()).decode().rstrip("=")
        payload_b64 = base64.urlsafe_b64encode(
            json.dumps({"sub": str(u.id), "roles": ["ADMIN"], "exp": int((datetime.now(timezone.utc) + timedelta(hours=1)).timestamp())}).encode()
        ).decode().rstrip("=")
        alg_none_tok = f"{header_b64}.{payload_b64}."
        assert client.get("/api/v1/reports/dashboard", headers=_auth_header(alg_none_tok)).status_code == 401

        # 3. Sửa payload token hợp lệ (giữ nguyên chữ ký cũ)
        h_part, p_part, s_part = valid_token.split(".")
        padded = p_part + "=" * (-len(p_part) % 4)
        claims = json.loads(base64.urlsafe_b64decode(padded))
        claims["roles"] = ["ADMIN"]
        tampered_p = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")
        tampered_tok = f"{h_part}.{tampered_p}.{s_part}"
        assert client.get("/api/v1/reports/dashboard", headers=_auth_header(tampered_tok)).status_code == 401

    def test_tc_sec_03_stale_jwt_enforces_latest_db_roles_and_lock_status(self, client, db):
        """TC-SEC-03 (DB-backed RBAC): Khi Admin thu hồi quyền STAFF hoặc khóa tài khoản, JWT cũ còn hạn vẫn bị chặn (403)."""
        admin = _create_user_with_role(db, f"sec3_adm_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "ADMIN")
        admin_token = _login(client, admin.email, "Pass@123")

        target = _create_user_with_role(db, f"sec3_u_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "STAFF")
        staff_token = _login(client, target.email, "Pass@123")

        # Kiểm tra trước khi thu hồi: truy cập /sessions OK
        assert client.get("/api/v1/sessions", headers=_auth_header(staff_token)).status_code == 200

        # Admin hạ quyền từ STAFF xuống CUSTOMER
        role_res = client.patch(
            f"/api/v1/users/{target.id}/roles",
            json={"role_codes": ["CUSTOMER"]},
            headers=_auth_header(admin_token),
        )
        assert role_res.status_code == 200

        # Dùng JWT cũ mang claim STAFF -> vẫn bị chặn 403 ở endpoint yêu cầu STAFF
        blocked_checkin = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(uuid.uuid4()), "vehicle_id": str(uuid.uuid4())},
            headers=_auth_header(staff_token),
        )
        assert blocked_checkin.status_code == 403

        # Admin khóa tài khoản -> JWT cũ còn hạn bị chặn 403 ngay cả ở endpoint CUSTOMER
        lock_res = client.patch(
            f"/api/v1/users/{target.id}/status",
            json={"status": "LOCKED"},
            headers=_auth_header(admin_token),
        )
        assert lock_res.status_code == 200
        assert client.get("/api/v1/vehicles", headers=_auth_header(staff_token)).status_code == 403

    def test_tc_sec_04_idor_cross_customer_isolation(self, client, db):
        """TC-SEC-04 (IDOR Protection): Customer A không thể xem/sửa/xóa/thanh toán tài nguyên của Customer B."""
        staff = _create_user_with_role(db, f"sec4_st_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "STAFF")
        cust_a = _create_user_with_role(db, f"sec4_a_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "CUSTOMER")
        cust_b = _create_user_with_role(db, f"sec4_b_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "CUSTOMER")

        veh_a = _create_test_vehicle(db, cust_a.id, f"30A-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        veh_b = _create_test_vehicle(db, cust_b.id, f"30B-{uuid.uuid4().hex[:5]}", "CAR_4_SEAT")
        slot_rsv = _create_test_slot(db, f"S4R-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")
        slot_ses = _create_test_slot(db, f"S4S-{uuid.uuid4().hex[:4]}", "CAR_4_SEAT")

        tok_a = _login(client, cust_a.email, "Pass@123")
        tok_b = _login(client, cust_b.email, "Pass@123")
        tok_s = _login(client, staff.email, "Pass@123")

        # Customer B tạo đặt chỗ
        start = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
        end = (datetime.now(timezone.utc) + timedelta(hours=4)).isoformat()
        rsv_b = client.post(
            "/api/v1/reservations",
            json={"slot_id": str(slot_rsv.id), "vehicle_id": str(veh_b.id), "start_at": start, "end_at": end},
            headers=_auth_header(tok_b),
        )
        assert rsv_b.status_code == 201
        rsv_b_id = rsv_b.json()["id"]

        # Customer B có hóa đơn chưa thanh toán
        ci = client.post(
            "/api/v1/sessions/check-in",
            json={"slot_id": str(slot_ses.id), "vehicle_id": str(veh_b.id)},
            headers=_auth_header(tok_s),
        )
        sess = db.query(ParkingSession).filter(ParkingSession.id == uuid.UUID(ci.json()["id"])).first()
        sess.entry_at = datetime.now(timezone.utc) - timedelta(minutes=30)
        db.commit()
        inv_b_id = client.post(f"/api/v1/sessions/{sess.id}/check-out", headers=_auth_header(tok_s)).json()["id"]

        # Customer A cố truy cập/hủy đặt chỗ của B -> 404
        assert client.get(f"/api/v1/reservations/{rsv_b_id}", headers=_auth_header(tok_a)).status_code == 404
        assert client.delete(f"/api/v1/reservations/{rsv_b_id}", headers=_auth_header(tok_a)).status_code == 404

        # Customer A cố xem/thanh toán hóa đơn của B -> 403
        assert client.get(f"/api/v1/invoices/{inv_b_id}", headers=_auth_header(tok_a)).status_code == 403
        assert client.post(
            f"/api/v1/invoices/{inv_b_id}/pay",
            json={"payment_method": "CASH"},
            headers=_auth_header(tok_a),
        ).status_code == 403

        # Customer A cố sửa/xóa xe của B -> 403; và query ?user_id=B chỉ trả về xe của A
        assert client.patch(
            f"/api/v1/vehicles/{veh_b.id}",
            json={"plate_number": "30Z-99999", "type": "CAR_4_SEAT"},
            headers=_auth_header(tok_a),
        ).status_code == 403
        assert client.delete(f"/api/v1/vehicles/{veh_b.id}", headers=_auth_header(tok_a)).status_code == 403

        list_v = client.get(f"/api/v1/vehicles?user_id={cust_b.id}", headers=_auth_header(tok_a))
        assert list_v.status_code == 200
        returned_ids = {item["id"] for item in list_v.json()}
        assert str(veh_b.id) not in returned_ids
        assert str(veh_a.id) in returned_ids

    def test_tc_sec_05_non_admin_blocked_from_sensitive_admin_mutations(self, client, db):
        """TC-SEC-05 (Vertical Privilege Escalation): CUSTOMER và STAFF bị chặn ở các endpoint quản trị nhạy cảm (403)."""
        cust = _create_user_with_role(db, f"sec5_c_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "CUSTOMER")
        staff = _create_user_with_role(db, f"sec5_s_{uuid.uuid4().hex[:5]}@test.vn", "Pass@123", "STAFF")
        tok_c = _login(client, cust.email, "Pass@123")
        tok_s = _login(client, staff.email, "Pass@123")
        lot = db.query(ParkingLot).first()

        for tok in (tok_c, tok_s):
            assert client.patch(
                f"/api/v1/users/{cust.id}/roles",
                json={"role_codes": ["ADMIN"]},
                headers=_auth_header(tok),
            ).status_code == 403
            assert client.patch(
                f"/api/v1/users/{cust.id}/status",
                json={"status": "LOCKED"},
                headers=_auth_header(tok),
            ).status_code == 403
            assert client.post(
                "/api/v1/pricing-rules",
                json={
                    "parking_lot_id": str(lot.id),
                    "name": "Unauthorized Rule",
                    "vehicle_type": "MOTORBIKE",
                    "calculation_type": "HOURLY",
                    "rate": "1000.00",
                },
                headers=_auth_header(tok),
            ).status_code == 403
            assert client.patch(
                "/api/v1/settings",
                json={"max_reservation_lead_hours": 72},
                headers=_auth_header(tok),
            ).status_code == 403
            assert client.get("/api/v1/admin/audit-logs", headers=_auth_header(tok)).status_code == 403


# ==============================================================================
# MODULE 6: KIẾN TRÚC TẦNG SERVICE (SERVICE LAYER ARCHITECTURE GUARD)
# Kỹ thuật: Contract Testing (hàm công khai tồn tại) + Layering Guard (không phụ thuộc web)
# ==============================================================================

# Hợp đồng công khai của từng module service — chốt sau refactor Router → Service → Model.
SERVICE_CONTRACT = {
    "auth_service": ["register_user", "authenticate", "create_token_for_user"],
    "parking_service": [
        "create_parking_lot", "update_parking_lot", "create_floor", "create_zone",
        "create_slot", "update_slot_status", "list_active_lots", "list_slots_by_lot",
        "list_floors_by_lot", "list_zones_by_floor",
    ],
    "vehicle_service": [
        "normalize_plate_number", "list_vehicles", "create_vehicle", "update_vehicle", "delete_vehicle",
    ],
    "reservation_service": [
        "check_slot_conflict", "expire_stale_reservations", "create_reservation",
        "cancel_reservation", "list_my_reservations", "get_reservation_detail",
    ],
    "session_service": [
        "check_in", "check_out", "pay_invoice", "apply_invoice_discount",
        "list_my_sessions", "list_invoices", "get_invoice",
    ],
    "pricing_service": [
        "calculate_fee", "build_pricing_snapshot", "resolve_pricing_rule", "resolve_pricing_for_slot",
    ],
    "pricing_rule_service": [
        "validate_pricing_bounds", "list_pricing_rules", "create_pricing_rule",
        "update_pricing_rule", "delete_pricing_rule",
    ],
    "system_settings_service": ["get_or_create_settings", "update_settings"],
    "user_service": ["list_users", "update_user_roles", "update_user_status"],
    "notification_service": [
        "list_my_notifications", "mark_notification_read",
        "mark_all_notifications_read", "create_notification",
    ],
    "report_service": ["dashboard", "list_audit_logs"],
}


class TestServiceLayerArchitecture:
    def test_all_service_modules_expose_expected_public_functions(self):
        """Mỗi module service phải công khai đúng các hàm nghiệp vụ đã chốt."""
        for module_name, functions in SERVICE_CONTRACT.items():
            module = importlib.import_module(f"app.services.{module_name}")
            for func_name in functions:
                func = getattr(module, func_name, None)
                assert callable(func), f"{module_name} thiếu hàm công khai '{func_name}'."

    def test_service_layer_is_decoupled_from_web_layer(self):
        """Tầng service không được import FastAPI/HTTPException — mọi lỗi đi qua ServiceError."""
        for module_name in SERVICE_CONTRACT:
            module = importlib.import_module(f"app.services.{module_name}")
            source = inspect.getsource(module)
            assert "fastapi" not in source.lower(), f"{module_name} phụ thuộc tầng web (fastapi)."
            assert "HTTPException" not in source, f"{module_name} ném HTTPException thay vì ServiceError."

