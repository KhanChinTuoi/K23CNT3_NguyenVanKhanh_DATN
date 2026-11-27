# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

1. **Khách hàng gửi xe (Customer):** Chủ phương tiện (ô tô, xe máy) đang cần tìm chỗ đỗ, đặt chỗ trước khi đến tòa nhà/trung tâm thương mại, theo dõi thời gian đỗ xe và thanh toán hóa đơn. Cần thao tác trực quan, tra cứu sơ đồ chỗ trống nhanh, nhận diện mã QR đặt chỗ tiện lợi.
2. **Nhân viên trực bãi (Staff / Gate Operator):** Người điều hành tại bốt gác cổng vào/ra. Cần xử lý nhanh các tác vụ check-in, check-out, kiểm tra biển số, xác thực đặt chỗ trước, thu phí và kích hoạt barrier mô phỏng với độ chuẩn xác tuyệt đối trong giờ cao điểm.
3. **Quản trị viên bãi xe (Admin / Facility Manager):** Người quản lý toàn bộ hệ thống bãi đỗ. Cần giám sát trạng thái sức chứa và tỷ lệ lấp đầy theo thời gian thực, quản lý phân tầng/khu vực/ô đỗ, cấu hình biểu giá linh hoạt, theo dõi nhật ký hoạt động (audit logs) và phân tích doanh thu.

## Product Purpose

Hệ thống Quản lý Bãi đỗ xe Thông minh (Smart Parking Management System) giải quyết bài toán ách tắc, thiếu minh bạch thông tin chỗ đỗ và sai sót trong tính phí thủ công tại các tòa nhà và trung tâm thương mại hiện đại. Sản phẩm cung cấp một giải pháp web tổng thể khép kín: từ khâu tìm kiếm và giữ chỗ trước, tiếp nhận xe vào bãi, tự động tính phí theo khung giờ với biểu giá linh hoạt, đến thanh toán mô phỏng và giải phóng ô đỗ tức thì.

Thành công của đồ án được định lượng qua:
- Vận hành mượt mà luồng nghiệp vụ khép kín từ đặt chỗ -> vào cổng -> tính tiền -> ra cổng.
- Không phát sinh xung đột đặt trùng ô đỗ hoặc phiên gửi xe lặp lại.
- Trình diễn kịch bản demo 5–8 phút trực quan, thuyết phục trước hội đồng đánh giá.

## Positioning

Hệ thống bãi đỗ xe thông minh chuyên nghiệp tích hợp cơ chế bảo vệ toàn vẹn dữ liệu ở cấp độ cơ sở dữ liệu:
- **Chống đặt chỗ chồng lấn bằng PostgreSQL GiST Exclusion Constraint** (`btree_gist` và `tstzrange`), ngăn chặn triệt để xung đột thời gian thực giữa các phiên đặt chỗ đồng thời mà không phụ thuộc hoàn toàn vào application lock.
- **Biểu giá linh hoạt và Snapshot giá bất biến:** Hỗ trợ tính phí theo giờ (HOURLY), theo khối thời gian (BLOCK), theo ngày (DAILY) cùng thời gian ân hạn (grace period); chụp lại cấu trúc giá áp dụng vào từng hóa đơn để đảm bảo lịch sử tài chính minh bạch và không bị ảnh hưởng khi bảng giá tương lai thay đổi.
- **Mô phỏng phần cứng IoT trực quan (Digital Twin):** Giả lập cảm biến ô đỗ, trạng thái thiết bị online/offline và cơ chế đóng/mở barrier ảo trực tiếp trên giao diện web mà không cần chi phí phần cứng vật lý đắt đỏ.

## Operating Context

- **Mô hình hoạt động:** Tòa nhà cao ốc / Trung tâm thương mại phức hợp với 1 bãi xe trung tâm quy mô nhiều tầng (Tầng hầm B1 dành cho xe máy, Tầng hầm B2 dành cho ô tô) chia thành các phân khu (Zone A, Zone B, Zone C) và các ô đỗ tiêu chuẩn.
- **Thiết bị vận hành:**
  - Máy tính tại bốt gác cho nhân viên trực cổng (màn hình cố định, thao tác bàn phím + chuột liên tục).
  - Trình duyệt di động hoặc máy tính cho khách hàng đặt chỗ trước khi khởi hành.
  - Màn hình giám sát lớn cho quản trị viên theo dõi toàn cảnh sơ đồ bãi xe.
- **Phong cách thị giác (Mode: Operate):** Ưu tiên tính chuẩn xác, tốc độ đọc lướt cao (scanability), độ tương phản cao, phân cấp thông tin rõ ràng, trạng thái màu sắc ô đỗ trực quan (Available: Xanh, Occupied: Đỏ, Reserved: Vàng, Maintenance: Xám).

## Capabilities and Constraints

- **Khả năng chức năng (P0 & P1 Core):**
  - Xác thực đa vai trò: JWT RBAC (Admin, Staff, Customer).
  - Quản lý phương tiện cá nhân với chuẩn hóa biển số (loại bỏ ký tự đặc biệt, chống đăng ký trùng lặp).
  - Tra cứu sơ đồ ô đỗ thời gian thực theo tầng, khu vực và loại phương tiện (Ô tô 4 chỗ, Xe máy).
  - Đặt chỗ trước có kiểm tra ràng buộc thời gian và thời hạn check-in (15 phút ân hạn).
  - Check-in tại cổng vào: hỗ trợ xe có đặt chỗ trước qua mã QR/mã đặt chỗ hoặc xe vãng lai (walk-in).
  - Check-out tại cổng ra: tự động tính thời gian đỗ thực tế và tính phí theo biểu giá hiện hành.
  - Hóa đơn & Thanh toán mô phỏng: xuất hóa đơn với mã giao dịch idempotent, hỗ trợ tiền mặt và quét QR demo.
  - Bảng điều khiển Quản trị (Admin Portal):
    - **Dashboard KPI tổng quan 8 chỉ số thời gian thực:**
      1. Tổng số vị trí đỗ xe trong toàn hệ thống.
      2. Số vị trí đang còn trống (AVAILABLE).
      3. Số vị trí đang được sử dụng (OCCUPIED).
      4. Số vị trí đang tạm ngừng / bảo trì (MAINTENANCE).
      5. Tổng số xe hiện đang gửi trong bãi (Active Sessions).
      6. Doanh thu lũy kế trong ngày (Today's Total Revenue VND).
      7. Tổng số lượt xe vào / ra trong ngày (Check-in / Check-out count).
      8. Tỷ lệ lấp đầy bãi đỗ xe tức thời (Occupancy Rate %).
    - **12 Phân hệ Quản trị cốt lõi:**
      1. Quản lý bãi đỗ (Parking Lots): thêm, sửa, đổi trạng thái hoạt động/tạm ngừng.
      2. Quản lý tầng & khu vực (Floors & Zones): phân chia theo tầng hầm (B1, B2) và zone.
      3. Quản lý vị trí đỗ (Parking Slots): mã ô, loại xe tiếp nhận, trạng thái vận hành, gán zone.
      4. Quản lý phương tiện (Vehicles): tra cứu biển số chuẩn hóa, chủ sở hữu, loại xe.
      5. Quản lý người dùng (Users & RBAC): danh sách tài khoản, gán quyền Admin/Staff/Customer, khóa/mở khóa.
      6. Quản lý vé xe & phiên gửi (Parking Sessions / Tickets): mã vé, thời gian vào/ra, trạng thái phiên.
      7. Quản lý đặt chỗ (Reservations): danh sách đặt trước, hạn check-in, hủy đặt chỗ.
      8. Quản lý thanh toán (Payments & Invoices): danh sách hóa đơn, số tiền, phương thức (Cash, QR, VNPay mock), trạng thái.
      9. Quản lý giá vé (Pricing Rules): cấu hình biểu giá theo loại xe, tính theo giờ/khối/ngày, thời gian ân hạn.
      10. Báo cáo thống kê (Reports & Analytics): biểu đồ doanh thu, lượt vào ra theo khung giờ, xuất file dữ liệu.
      11. Nhật ký hệ thống (Audit Logs): ghi vết người thực hiện, hành động, thời điểm, IP.
      12. Cài đặt hệ thống (Settings): cấu hình thời gian giữ chỗ, ân hạn, thông tin vận hành bãi xe.
  - **Cổng Khách Hàng (Customer Portal - Dịch vụ Tự phục vụ 24/7):**
    - **Dashboard Cá nhân & Xe đang gửi (Live Session & Vehicle Locator):**
      - Thẻ trạng thái xe đang gửi thời gian thực: Tầng đỗ, Vị trí ô, Thời điểm vào, Đồng hồ đếm giờ đỗ trực tiếp.
      - Chi phí tạm tính cập nhật theo phút bám sát bảng giá niêm yết.
      - Vé xe điện tử (Digital Ticket) tích hợp mã QR cá nhân để xuất trình tại cổng ra.
    - **Sơ đồ Ô đỗ & Đặt chỗ trước (Interactive Slot Map & Booking):**
      - Bản đồ lưới ô đỗ trực quan theo từng tầng hầm (B1, B2), lọc theo loại phương tiện.
      - Phối màu trạng thái chuẩn: Xanh (Trống), Đỏ (Đang đỗ), Vàng (Đã đặt trước), Xám (Bảo trì).
      - Đặt chỗ nhanh trong 3 bước: Chọn xe cá nhân -> Chọn ô đỗ trống -> Chọn khung giờ hẹn.
      - Sinh mã đặt chỗ `RSV-...` và mã QR Demo tức thì; tự tính thời hạn check-in (Start time + 15 phút ân hạn).
      - Ngăn chặn xung đột đặt trùng ô đỗ/thời gian bằng cơ chế GiST exclusion.
    - **Quản lý Phương tiện của tôi (My Registered Vehicles):**
      - Danh sách phương tiện cá nhân đã đăng ký (Biển số hiển thị, Biển số chuẩn hóa, Hãng/Mẫu xe, Màu sơn).
      - Thêm xe mới với kiểm tra trùng lặp và tự động chuẩn hóa chữ hoa.
    - **Quản lý Đặt chỗ của tôi (My Reservations):**
      - Theo dõi danh sách đặt chỗ: Đang hiệu lực (CONFIRMED), Đã vào bãi (CHECKED_IN), Đã hủy (CANCELLED), Hết hạn (EXPIRED).
      - Thao tác Hủy đặt chỗ chủ động kèm hoàn trả ô đỗ về trạng thái AVAILABLE.
    - **Lịch sử Gửi xe & Hóa đơn Điện tử (History & Invoices):**
      - Tra cứu toàn bộ lịch sử các lượt gửi xe đã kết thúc.
      - Xem chi tiết hóa đơn: Thời lượng, đơn giá áp dụng, tiền gốc, giảm giá, tổng tiền VND.
      - Nút "Thanh toán Demo" tích hợp: Mô phỏng thanh toán quét mã QR (MoMo / VNPay demo) hoặc Tiền mặt, sinh mã giao dịch `TXN-...` duy nhất.
    - **Bảng Giá Niêm Yết Công Khai (Public Rate Card):**
      - Tra cứu minh bạch biểu giá từng loại xe, thời gian miễn phí ân hạn (15 phút), mức giá trần ngày.
    - **Trung tâm Thông báo Cá nhân (Notifications Drawer):**
      - Thông báo xác nhận đặt chỗ thành công, cảnh báo sắp đến hạn check-in, biên lai thanh toán điện tử.
- **Ràng buộc kỹ thuật:**
  - Kiến trúc: Frontend SPA (React + TypeScript + Vite + Tailwind CSS) kết nối REST API Backend (Python FastAPI + SQLAlchemy + PostgreSQL).
  - Tiền tệ: Lưu trữ và tính toán bằng kiểu dữ liệu số thực chính xác cao (`NUMERIC/DECIMAL`), không dùng float.
  - Mô phỏng: Cảm biến siêu âm, barrier và OCR biển số được mô phỏng logic phần mềm trong phạm vi đồ án, không tích hợp phần cứng vật lý bắt buộc.

## Brand Commitments

- **Tên sản phẩm:** Smart Parking Management System (Hệ thống Quản lý Bãi đỗ xe Thông minh).
- **Ngôn ngữ giao diện:** Tiếng Việt chuẩn mực kỹ thuật, nhãn rõ ràng, thuật ngữ bãi xe chính xác (Check-in, Check-out, Ô đỗ, Tầng hầm, Biển số xe).
- **Bộ nhận diện thương hiệu:** Màu xanh dương kỹ thuật (Navy/Slate/Blue) tượng trưng cho hạ tầng công nghệ và sự tin cậy, kết hợp với hệ thống màu chỉ báo giao thông chuẩn mực (Xanh lá - Chỗ trống, Đỏ - Có xe, Hổ phách/Vàng - Giữ chỗ).

## Evidence on Hand

- Kế hoạch triển khai đồ án 7 tuần với 120 tiêu chí chức năng và 12 kịch bản kiểm thử (TC01–TC12).
- Sơ đồ quan hệ thực thể chuẩn hóa [`smart_parking_erd.puml`](file:///C:/DATN/DATN/smart_parking_erd.puml) và mã DDL [`schema.sql`](file:///C:/DATN/DATN/smart-parking/backend/app/db/schema.sql).
- Dữ liệu mẫu hoàn chỉnh [`seed_data.sql`](file:///C:/DATN/DATN/smart-parking/backend/app/db/seed_data.sql) với các tài khoản thử nghiệm:
  - Admin: `admin@parking.vn`
  - Staff: `staff01@parking.vn`
  - Customer: `customer01@gmail.com`
- Backend FastAPI đã hiện thực sẵn sàng các endpoint REST API lõi tại `smart-parking/backend/app/api/v1/`.

## Product Principles

1. **Chính xác trên hết (Correctness Over Guesswork):** Tính tiền, kiểm tra ô trống và xung đột đặt chỗ phải được chứng thực từ CSDL; không để frontend tự biên tự diễn trạng thái tài chính.
2. **Thao tác nhanh cho cổng trực (High-Throughput Gate Flow):** Luồng check-in và check-out của nhân viên tại cổng phải hoàn thành chỉ trong 1-2 click chuột hoặc quét mã nhanh, không yêu cầu điền form rườm rà.
3. **Minh bạch thông tin (Status Transparency):** Khách hàng luôn biết chính xác ô đỗ của mình ở đâu, thời gian đã gửi, và công thức tính tiền minh bạch từng phút.
4. **Trực quan hóa vận hành (Visible Digital Twin):** Mọi sự kiện vào/ra, đổi trạng thái ô đỗ đều được phản ánh trực quan trên sơ đồ tầng để người quản lý dễ dàng giám sát.

## Accessibility & Inclusion

- Giao diện đạt chuẩn WCAG AA về độ tương phản chữ và nền, đặc biệt các huy hiệu (badges) trạng thái ô đỗ phải có cả màu sắc lẫn nhãn chữ/biểu tượng để người khiếm khuyết thị giác màu vẫn nhận biết được chính xác.
- Form nhập biển số và khung giờ có cơ chế gợi ý và bắt lỗi rõ ràng, bàn phím điều hướng được thuận tiện.
