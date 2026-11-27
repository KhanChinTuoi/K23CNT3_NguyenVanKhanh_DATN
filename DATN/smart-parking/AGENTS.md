# HƯỚNG DẪN DỰ ÁN CHO AGENT: KẾT HỢP SKILL IMPECCABLE VÀ UI/UX PRO MAX

> **Dự án:** Hệ thống Quản lý Bãi đỗ xe Thông minh (Smart Parking Management System)  
> **Nền tảng:** React + TypeScript + Vite + Tailwind CSS (Frontend) • FastAPI + PostgreSQL (Backend)  
> **Chế độ sản phẩm:** `Mode: Operate` (Bám sát [`PRODUCT.md`](./PRODUCT.md))

---

## 1. NGUYÊN TẮC CỐT LÕI CỦA DỰ ÁN

Mọi Agent khi thực hiện tác vụ trên repository này phải tuân thủ nghiêm ngặt các quy tắc sau:

1. **Backend là Nguồn Chân Lý Duy Nhất (Single Source of Truth):**
   - Không tin tưởng trạng thái tính phí hoặc kiểm tra ô trống do Frontend gửi lên.
   - Mọi phép tính tiền tệ phải xử lý bằng kiểu dữ liệu chính xác cao (`NUMERIC/DECIMAL`), không dùng float.
   - Trạng thái ô đỗ và xung đột đặt chỗ phải được bảo vệ bởi PostgreSQL GiST Exclusion Constraint và Database Transaction.
2. **Phân quyền 3 Vai Trò Rõ Ràng (RBAC):**
   - `CUSTOMER`: Quản lý xe, xem sơ đồ ô trống, đặt chỗ trước, xem lịch sử và thanh toán hóa đơn.
   - `STAFF`: Thao tác cổng vào (Check-in), cổng ra (Check-out & Thu phí), mở barrier mô phỏng, xử lý ngoại lệ.
   - `ADMIN`: Quản lý hạ tầng bãi/tầng/khu vực/ô đỗ, cấu hình biểu giá, xem dashboard thống kê, tra cứu nhật ký audit.
3. **Triết lý Thiết kế: Mode: Operate:**
   - Ưu tiên tính chuẩn xác, tốc độ quét mắt cao (high scanability), độ tương phản cao, thao tác nhanh trong 1–2 bước.
   - Tuyệt đối loại bỏ "AI slop" (màu gradient tím-xanh mặc định, viền màu mè vô căn cứ, bố cục thẻ bài rập khuôn thiếu điểm nhấn).

---

## 2. PHÂN VAI & CHIẾN LƯỢC KẾT HỢP 2 SKILL

Hệ thống đã tích hợp 2 skill thiết kế hàng đầu trong thư mục `.agent/skills/`:

```
┌────────────────────────────────────────────────────────────────────────┐
│             SKILL 1: IMPECCABLE (.agent/skills/impeccable)             │
│  - Vai trò: Đạo diễn thiết kế (Design Director) & Kiểm định chất lượng │
│  - Thế mạnh: Chặn anti-patterns, quy định vòng đời thiết kế UI,       │
│    kiểm soát độ hoàn thiện (craft floor), xử lý trạng thái biên.       │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ Chỉ đạo & đặt yêu cầu
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│           SKILL 2: UI/UX PRO MAX (.agent/skills/ui-ux-pro-max)         │
│  - Vai trò: Kho Dữ liệu & Tri thức Thiết kế (Design Intelligence)      │
│  - Thế mạnh: Cung cấp thông số kỹ thuật chính xác: CSS tokens, 80 styles,│
│    192 bảng màu theo sản phẩm, 74 cặp font, chuẩn Touch 44px & A11y.   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. QUY TRÌNH 4 BƯỚC PHÁT TRIỂN MÀN HÌNH MỚI

Khi được yêu cầu xây dựng hoặc tinh chỉnh bất kỳ giao diện nào (Staff Console, Customer Booking, Admin Dashboard), Agent bắt buộc thực hiện theo chu trình 4 bước:

### Bước 1: Định hình Trải nghiệm (Shape - Dùng Impeccable)
* Tham khảo hướng dẫn: `.agent/skills/impeccable/reference/shape.md`.
* Xác định rõ:
  * Ai là người dùng chính của màn hình? (Customer / Staff / Admin).
  * Mục tiêu số 1 cần hoàn thành trên màn hình này là gì?
  * Đặt trong `Mode: Operate`: Thông tin nào cần to và nổi bật nhất? Thao tác nào cần nhanh nhất?
  * Liệt kê các trạng thái biên bắt buộc: Loading skeleton, Empty state (khi chưa có xe/ô đỗ), Error state (lỗi kết nối, trùng lặp).

### Bước 2: Tra cứu Dữ liệu Thiết kế Chuẩn (Design Intelligence - Dùng UI/UX Pro Max)
* Sử dụng bộ dữ liệu hoặc script tra cứu của UI/UX Pro Max:
  * **Style chủ đạo:** `data-dense-dashboard` (cho Staff Gate và Admin) và `bento-box-grid` (cho Customer Portal).
  * **Bảng màu giao thông/vận hành chuẩn:**
    * Nền & Khung: Slate 50/100, Border Slate 200/300, Text chính Slate 900, Text phụ Slate 500.
    * Nhận diện thương hiệu: Deep Navy (`#0F172A`) kết hợp Industrial Blue (`#2563EB`).
    * Trạng thái Ô đỗ & Phiên gửi:
      * **Trống (AVAILABLE):** Emerald (`#10B981` / `bg-emerald-50 text-emerald-700 border-emerald-300`).
      * **Đang đỗ (OCCUPIED):** Rose/Red (`#EF4444` / `bg-rose-50 text-rose-700 border-rose-300`).
      * **Đã đặt trước (RESERVED):** Amber (`#F59E0B` / `bg-amber-50 text-amber-700 border-amber-300`).
      * **Bảo trì (MAINTENANCE):** Slate/Gray (`#64748B` / `bg-slate-100 text-slate-600 border-slate-300`).
  * **Quy chuẩn UX bất biến (Ưu tiên 1 & 2):**
    * Touch target tối thiểu **44 × 44px** cho các nút hành động chính (nút Check-in, Mở Barrier, Thanh toán).
    * Độ tương phản màu chữ đạt chuẩn WCAG AA (tối thiểu **4.5:1**).
    * Badges trạng thái phải có cả **Màu sắc** + **Nhãn chữ** + **Icon** (không dựa đơn độc vào màu sắc).

### Bước 3: Triển khai Mã nguồn Thực chiến (Implementation)
* Viết code sạch bằng React + TypeScript + Tailwind CSS:
  * Sử dụng các class tiện ích có ngữ nghĩa (`font-semibold`, `text-slate-900`, `tracking-tight`).
  * Tránh hard-code màu lạ, sử dụng bảng màu Tailwind chuẩn (`slate`, `blue`, `emerald`, `rose`, `amber`).
  * Tách biệt rõ ràng giữa logic gọi API (`src/api/`) và thành phần giao diện (`src/components/`).
  * Form nhập liệu có validation trực tiếp dưới trường nhập, hiển thị thông báo lỗi rõ ràng.

### Bước 4: Kiểm định & Hoàn thiện (Harden & Polish - Dùng Impeccable)
* Đọc lại tiêu chuẩn sàn: `.agent/skills/impeccable/reference/craft-floor.md`.
* Áp dụng lệnh tinh chỉnh:
  * **Harden:** Đảm bảo khi mất mạng hoặc API trả về lỗi 400/404/409, giao diện không bị trắng màn hình mà hiển thị thông báo thân thiện kèm nút thử lại.
  * **Polish:** Cân chỉnh khoảng cách đệm (padding: `p-4`, `p-6`), kích thước chữ (`text-xs`, `text-sm`, `text-base`), độ bo tròn đồng nhất (`rounded-lg` hoặc `rounded-xl`).
  * Chạy công cụ kiểm tra (nếu có môi trường Node):
    `C:\DATN\.agent\skills\impeccable\scripts\impeccable.cmd detect <file_path>`

---

## 4. BẢNG TRA CỨU NHANH CHO CÁC MÀN HÌNH TRỌNG TÂM

| Màn hình | Người dùng | Định hướng Style | Thao tác trọng tâm cần tối ưu |
| :--- | :--- | :--- | :--- |
| **Staff Gate Console** (Cổng vào & Cổng ra) | Staff | `data-dense-dashboard` | Nhập biển số / Quét mã QR -> Xem trạng thái hợp lệ -> 1 Click Xác nhận vào/ra & Mở Barrier ảo. |
| **Customer Booking** (Sơ đồ bãi & Đặt chỗ) | Customer | `bento-box-grid` + Map View | Chọn tầng hầm (B1/B2) -> Xem lưới ô đỗ trực quan (Xanh/Đỏ/Vàng) -> Chọn giờ -> Đặt chỗ sinh mã QR demo. |
| **Admin Overview** (Bảng điều khiển & Giám sát) | Admin | `data-dense-dashboard` | 4 thẻ KPI lớn trên đầu (Tổng ô, Đang trống, Xe đang gửi, Doanh thu hôm nay) -> Biểu đồ lượt vào ra và sơ đồ lấp đầy. |
| **Quản lý Xe & Hóa đơn** | Customer | Clean List with Details Drawer | Thêm biển số có chuẩn hóa chữ hoa, danh sách hóa đơn kèm trạng thái Đã thanh toán / Chưa thanh toán. |

---

## 5. ĐƯỜNG DẪN TÀI NGUYÊN QUAN TRỌNG

* **Tài liệu Định nghĩa Sản phẩm:** [`PRODUCT.md`](./PRODUCT.md)
* **Kế hoạch Đồ án 7 Tuần:** Xem lại bảng chức năng A-L và 12 Test Cases (TC01-TC12) trong tài liệu gốc.
* **Tài liệu Skill Impeccable:**
  * Khung thiết kế & nguyên tắc: [`.agent/skills/impeccable/SKILL.md`](./.agent/skills/impeccable/SKILL.md)
  * Bộ tiêu chuẩn sàn (Bắt buộc đọc trước khi sửa UI): [`.agent/skills/impeccable/reference/craft-floor.md`](./.agent/skills/impeccable/reference/craft-floor.md)
  * Hướng dẫn Mode Operate: [`.agent/skills/impeccable/reference/operate.md`](./.agent/skills/impeccable/reference/operate.md)
* **Tài liệu Skill UI/UX Pro Max:**
  * Bảng tra cứu 120 nguyên tắc UX: [`.agent/skills/ui-ux-pro-max/references/quick-reference.md`](./.agent/skills/ui-ux-pro-max/references/quick-reference.md)
  * Quy chuẩn Pro Rules & Checklist: [`.agent/skills/ui-ux-pro-max/references/pro-rules.md`](./.agent/skills/ui-ux-pro-max/references/pro-rules.md)
  * Script tra cứu: `python .agent/skills/ui-ux-pro-max/scripts/search.py "<query>" --domain <domain>`

---
*Mọi thay đổi giao diện hoặc logic mới trên dự án đều phải bảo đảm tính nhất quán với hướng dẫn này.*
