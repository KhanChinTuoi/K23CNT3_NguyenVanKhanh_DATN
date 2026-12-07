from fastapi import APIRouter
from app.api.v1.endpoints import (
    health, auth, parking, vehicles, reservations, sessions, reports,
    pricing_rules, users, notifications, system_settings,
)

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health Check"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(parking.router, tags=["Parking Infrastructure & Slots"])
api_router.include_router(vehicles.router, tags=["Vehicles Management"])
api_router.include_router(reservations.router, tags=["Reservations - Đặt chỗ trước"])
api_router.include_router(sessions.router, tags=["Sessions & Invoices - Gửi xe & Thanh toán"])
api_router.include_router(reports.router, tags=["Reports & Audit"])
api_router.include_router(pricing_rules.router, tags=["Pricing Rules - Biểu giá"])
api_router.include_router(users.router, tags=["Users & RBAC - Quản lý người dùng"])
api_router.include_router(notifications.router, tags=["Notifications - Thông báo"])
api_router.include_router(system_settings.router, tags=["System Settings - Cấu hình hệ thống"])
