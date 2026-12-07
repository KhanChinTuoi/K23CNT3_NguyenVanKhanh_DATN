from datetime import datetime, time, timedelta, timezone
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.v1.endpoints.auth import require_roles
from app.api.v1.endpoints.reservations import expire_stale_reservations
from app.db.database import get_db
from app.models.models import AuditLog, Invoice, ParkingSession, ParkingSlot, User

router = APIRouter()


@router.get("/reports/dashboard")
def dashboard(db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    """Current operational KPIs and today's totals, computed from persisted records."""
    # Đồng bộ trạng thái đặt chỗ quá hạn trước khi thống kê ô trống/đang đỗ.
    expire_stale_reservations(db)
    now = datetime.now(timezone.utc)
    start = datetime.combine(now.date(), time.min, tzinfo=timezone.utc)
    end = start + timedelta(days=1)
    slot_counts = dict(db.query(ParkingSlot.status, func.count(ParkingSlot.id)).group_by(ParkingSlot.status).all())
    total = sum(slot_counts.values())
    usable = total - slot_counts.get("MAINTENANCE", 0)
    revenue = db.query(func.coalesce(func.sum(Invoice.total_amount), 0)).filter(
        Invoice.status == "PAID", Invoice.paid_at >= start, Invoice.paid_at < end
    ).scalar()
    entries = db.query(func.count(ParkingSession.id)).filter(ParkingSession.entry_at >= start, ParkingSession.entry_at < end).scalar()
    exits = db.query(func.count(ParkingSession.id)).filter(ParkingSession.exit_at >= start, ParkingSession.exit_at < end).scalar()
    return {
        "total_slots": total,
        "available_slots": slot_counts.get("AVAILABLE", 0),
        "occupied_slots": slot_counts.get("OCCUPIED", 0),
        "maintenance_slots": slot_counts.get("MAINTENANCE", 0),
        "active_sessions": db.query(func.count(ParkingSession.id)).filter(ParkingSession.status == "OPEN").scalar(),
        "today_revenue": Decimal(str(revenue or 0)),
        "today_check_ins": entries,
        "today_check_outs": exits,
        "occupancy_rate_percent": round(slot_counts.get("OCCUPIED", 0) * 100 / usable, 2) if usable else 0,
    }


@router.get("/admin/audit-logs")
def audit_logs(
    offset: int = 0,
    limit: int = 50,
    actor_id: UUID | None = None,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    limit = min(max(limit, 1), 100)
    query = db.query(AuditLog)
    if actor_id:
        query = query.filter(AuditLog.actor_id == actor_id)
    rows = query.order_by(AuditLog.created_at.desc()).offset(max(offset, 0)).limit(limit).all()
    return [
        {
            "id": row.id, "actor_id": row.actor_id, "action": row.action,
            "entity_type": row.entity_type, "entity_id": row.entity_id,
            "old_values": row.old_values, "new_values": row.new_values,
            "reason": row.reason, "ip_address": row.ip_address, "created_at": row.created_at,
        }
        for row in rows
    ]
