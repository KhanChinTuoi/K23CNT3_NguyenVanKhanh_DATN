from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.v1.endpoints.auth import require_roles
from app.db.database import get_db
from app.models.models import User
from app.services import report_service

router = APIRouter()


@router.get("/reports/dashboard")
def dashboard(db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    """Current operational KPIs and today's totals, computed from persisted records."""
    return report_service.dashboard(db)


@router.get("/admin/audit-logs")
def audit_logs(
    offset: int = 0,
    limit: int = 50,
    actor_id: UUID | None = None,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    return report_service.list_audit_logs(db, offset=offset, limit=limit, actor_id=actor_id)
