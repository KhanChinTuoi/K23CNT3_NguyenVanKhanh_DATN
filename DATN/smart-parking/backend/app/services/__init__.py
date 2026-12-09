"""Tầng nghiệp vụ (service layer) của hệ thống Smart Parking.

Tập trung logic nghiệp vụ lõi để các endpoint HTTP chỉ còn nhiệm vụ xác thực,
phân quyền và định dạng phản hồi. Các module:

- ``auth_service``            — đăng ký, xác thực, sinh JWT.
- ``parking_service``         — hạ tầng bãi/tầng/khu vực/ô đỗ.
- ``vehicle_service``         — quản lý phương tiện & chuẩn hóa biển số.
- ``reservation_service``     — đặt chỗ trước, chống xung đột thời gian.
- ``session_service``         — check-in/check-out, hóa đơn, thanh toán.
- ``pricing_service``         — tính phí & tra cứu biểu giá khi check-out.
- ``pricing_rule_service``    — CRUD cấu hình biểu giá (ADMIN).
- ``system_settings_service`` — cấu hình hệ thống dùng chung.
- ``user_service``            — quản lý người dùng & vai trò (ADMIN).
- ``notification_service``    — thông báo người dùng.
- ``report_service``          — dashboard KPI & nhật ký audit.

Quy ước chung: mọi hàm là hàm độc lập nhận ``db: Session`` và tham số keyword-only;
lỗi nghiệp vụ được ném qua :class:`app.services.exceptions.ServiceError` (ánh xạ HTTP
tại ``app.main``), không ném ``HTTPException`` để giữ tầng service độc lập với web.
"""
