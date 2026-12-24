# Feature Specification: Điền nhanh hồ sơ gia sư từ CV

**Feature Branch**: `feat/cv-ocr-autofill` | **Created**: 2026-12-24 | **Status**: Draft

**Input**: Chuyển nội dung CV (file văn bản hoặc hình ảnh) thành thông tin tự điền trong form hồ sơ gia sư.

## User stories

1. **US1 - Đọc CV (P1)**: gia sư đang làm hồ sơ gửi một CV và nhận lại thông tin đọc được.
   Kiểm tra độc lập: gọi API với CV giả, nhận đúng các trường, database không đổi.
2. **US2 - Chọn và áp dụng (P1)**: gia sư so sánh thông tin đang có với thông tin từ CV, chọn ô muốn dùng.
   Kiểm tra độc lập: ô đã nhập giữ nguyên nếu không được chọn; ô được chọn vào form và lưu nháp được.
3. **US3 - Khi không đọc được (P2)**: gia sư được báo rõ lý do và vẫn nhập tay như cũ.

## Functional requirements

- **FR-001**: Chỉ gia sư đã đăng nhập có hồ sơ còn sửa được mới dùng được.
- **FR-002**: Nhận PDF, DOCX, JPG, PNG, WEBP; tối đa 10 MB; PDF tối đa 5 trang, không có mật khẩu. Kiểm tra
  theo nội dung file, không chỉ theo đuôi file.
- **FR-003**: Phải có đồng ý gửi CV cho dịch vụ AI bên ngoài ở mỗi lần gửi. Ô đồng ý không được tick sẵn.
- **FR-004**: Không lưu file CV. Không ghi nội dung CV hay kết quả đọc vào database, cache hay log.
- **FR-005**: Đọc CV không tự thay đổi hồ sơ. Dữ liệu chỉ được lưu qua luồng lưu nháp hiện có.
- **FR-006**: Thông tin CV không ghi thì để trống. Môn và cấp học phải có trong danh mục đang hoạt động.
- **FR-007**: Không điền học phí, ảnh đại diện, khu vực, hình thức dạy, file chứng chỉ.
- **FR-008**: Mỗi tài khoản đọc tối đa 5 lần mỗi ngày.
- **FR-009**: Quá 30 giây thì dừng và báo lỗi. Mọi lỗi đều không làm mất dữ liệu đang có trong form.
- **FR-010**: Chưa cấu hình dịch vụ AI thì không hiện tính năng.

## Success criteria

- Trên bộ CV giả: họ tên, số điện thoại, trường đúng từ 95%; trường bịa dưới 1%; 95% số lần xong trong 15 giây.

## Out of scope

Xác minh bằng cấp, đọc CV cho hồ sơ đã duyệt, lưu CV để người học xem, chữ viết tay.
