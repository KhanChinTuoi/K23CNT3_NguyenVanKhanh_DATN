# Design System: Smart Parking Management System

<!-- impeccable:design-schema 1 -->

## Design System Summary
Hệ thống thiết kế theo chuẩn **Mode: Operate** kết hợp **Data-Dense Dashboard** và **High-Contrast Operations Palette** từ UI/UX Pro Max, phục vụ hệ thống quản lý bãi đỗ xe thông minh.

---

## 1. Bảng Màu (Color Tokens)

### 1.1. Màu Nền & Cấu Trúc
- **Primary / Brand:** `#0F172A` (Deep Navy) & `#2563EB` (Industrial Tech Blue)
- **Background App:** `#F8FAFC` (Slate 50)
- **Surface / Card:** `#FFFFFF` (White)
- **Sidebar & Header:** `#0F172A` (Slate 900) với text `#F8FAFC`
- **Border / Divider:** `#E2E8F0` (Slate 200) & `#CBD5E1` (Slate 300)
- **Text Chính:** `#0F172A` (Slate 900)
- **Text Phụ / Nhãn:** `#64748B` (Slate 500)

### 1.2. Màu Ngữ Nghĩa Vận Hành (Semantic Status Colors)
- **AVAILABLE (Còn trống):**
  - Text: `#047857` (Emerald 700)
  - Background: `#ECFDF5` (Emerald 50)
  - Border: `#A7F3D0` (Emerald 200)
  - Dot: `#10B981` (Emerald 500)
- **OCCUPIED (Có xe đỗ):**
  - Text: `#B91C1C` (Rose 700)
  - Background: `#FFF1F2` (Rose 50)
  - Border: `#FECDD3` (Rose 200)
  - Dot: `#EF4444` (Rose 500)
- **RESERVED (Đã đặt trước):**
  - Text: `#B45309` (Amber 700)
  - Background: `#FFFBEB` (Amber 50)
  - Border: `#FDE68A` (Amber 200)
  - Dot: `#F59E0B` (Amber 500)
- **MAINTENANCE (Bảo trì):**
  - Text: `#475569` (Slate 600)
  - Background: `#F1F5F9` (Slate 100)
  - Border: `#CBD5E1` (Slate 300)
  - Dot: `#64748B` (Slate 500)

---

## 2. Typography & Phân Cấp Thị Giác

- **Font Family:** `Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **Monospace / Tabular Data:** `ui-monospace, SFMono-Regular, "Fira Code", monospace` (dành cho Biển số xe, Mã đặt chỗ, Số tiền, Thời gian).
- **Phân cấp kích thước:**
  - Metric Big Number (KPIs): `text-2xl` đến `text-3xl font-extrabold tracking-tight`
  - Page Title: `text-xl font-bold text-slate-900`
  - Section Header: `text-sm font-semibold text-slate-800 uppercase tracking-wider`
  - Body Text: `text-sm text-slate-700 leading-normal`
  - Caption / Metadata: `text-xs text-slate-500 font-medium`

---

## 3. Quy Chuẩn Thành Phần (Component Standards)

1. **KPI Stat Card:**
   - Bo góc `rounded-xl`, viền `border border-slate-200/80`, bóng nhẹ `shadow-sm`.
   - Có Icon nhận diện trong khối màu `w-10 h-10 rounded-lg flex items-center justify-center`.
   - Số liệu to nổi bật kèm nhãn phụ mô tả % biến động hoặc trạng thái.
2. **Bảng Dữ Liệu (Data Table):**
   - Sticky header với `bg-slate-50 text-slate-600 font-semibold text-xs tracking-wider uppercase border-b border-slate-200`.
   - Hàng bảng có `hover:bg-slate-50/80 transition-colors`, padding chuẩn `py-3 px-4`.
   - Phân trang rõ ràng, tìm kiếm nhanh và bộ lọc dropdown.
3. **Modal & Form Thao Tác:**
   - Nút hành động chính (Primary CTA): `bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg shadow-sm`.
   - Touch Target: Đảm bảo tối thiểu `44px` chiều cao cho các nút bấm chính.
   - Nhãn form rõ ràng, bắt lỗi đỏ ngay dưới trường nhập.

---

## 4. Định Hướng Giao Diện Khách Hàng (Customer Portal - Bento Box Grid)

- **Style Chủ Đạo:** `bento-box-grid` kết hợp Interactive Parking Slot Map.
- **Bố Cục Bento:**
  - Thẻ Vé Xe Đang Gửi (Live Active Session Bento): Chiếm vị trí nổi bật nhất với đồng hồ đếm giờ trực tiếp, mã QR demo, ô đỗ chỉ định và chi phí tạm tính.
  - Thẻ Tìm & Đặt Chỗ Nhanh (Quick Booking Bento): Lưới ô đỗ tương tác nhiều tầng, chọn xe, chọn giờ, kiểm tra xung đột GiST.
  - Thẻ Xe Của Tôi (My Registered Vehicles Bento): Quản lý biển số, thêm xe mới, loại xe.
  - Thẻ Hóa Đơn & Thanh Toán (Invoices Bento): Trạng thái thanh toán, nút thanh toán QR MoMo/VNPay giả lập.
- **Quy Chuẩn Tương Tác:**
  - Bo góc `rounded-2xl`, hiệu ứng đổ bóng thanh thoát `shadow-sm hover:shadow-md transition-all duration-200`.
  - Nút bấm chính đạt chuẩn Touch Target tối thiểu **44 × 44px**.
  - Không sử dụng các gradient tím-xanh rập khuôn ("AI slop"), chỉ dùng Deep Navy, Tech Blue và các màu trạng thái giao thông rõ ràng.
