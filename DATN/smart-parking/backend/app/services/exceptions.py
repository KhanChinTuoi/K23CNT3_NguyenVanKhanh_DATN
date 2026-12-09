"""Ngoại lệ nghiệp vụ dùng chung cho tầng service."""


class ServiceError(Exception):
    """Lỗi nghiệp vụ ở tầng service.

    Mang theo mã HTTP tương ứng để tầng API ánh xạ thẳng sang phản hồi cho client
    (đăng ký một exception handler duy nhất tại `app.main`).
    """

    def __init__(self, status_code: int, detail: str):
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)
