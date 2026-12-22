# Feature Specification: Buổi học có xác nhận, hoàn tiền và ứng tuyển nhu cầu

**Feature Branch**: `feat/report` | **Created**: 2026-12-22 | **Status**: Implemented

**Input**: Năm lỗ hổng nghiệp vụ trong báo cáo PBL3: tổng quan gia sư dùng số liệu mẫu, người học tự xác nhận thanh toán, không có buổi học, hủy sau thanh toán không nói tới tiền, nhu cầu đăng lên không có ai trả lời được.

## User stories

1. **Tổng quan gia sư (P1)**: gia sư thấy số học sinh, buổi hôm nay, cơ hội mới, yêu cầu chờ phản hồi và việc cần làm, lấy từ dữ liệu của chính họ.
2. **Thanh toán hai bên (P1)**: gia sư khai báo tài khoản ngân hàng; người học báo đã chuyển; chỉ khi gia sư xác nhận đã nhận thì yêu cầu mới `PAID`.
3. **Buổi học (P1)**: khi chốt thỏa thuận, hệ thống sinh đủ số buổi từ lịch. Gia sư điểm danh, người học xác nhận hoặc báo chưa học. Đủ buổi mới hoàn thành và đánh giá.
4. **Hủy sau thanh toán (P1)**: hệ thống ghi số tiền gia sư cần hoàn; người học xác nhận khi đã nhận.
5. **Nhu cầu và ứng tuyển (P1)**: chỉ người học đã đăng nhập mới đăng được; gia sư khớp nhu cầu ứng tuyển một lần; người học xem gia sư ứng tuyển rồi thuê.

## Functional requirements

- **FR-001**: Không có tài khoản ngân hàng của gia sư thì không tạo được thanh toán chuyển khoản (`tutor_bank_missing`). QR của khoản chưa chuyển luôn theo tài khoản mới nhất.
- **FR-002**: Người học báo chuyển đưa khoản về `AWAITING_CONFIRMATION`. Gia sư trả lời đã nhận (`PAID`) hoặc chưa nhận (`PENDING`).
- **FR-003**: Chỉ điểm danh được buổi đã kết thúc theo giờ Việt Nam, của yêu cầu đã `PAID`.
- **FR-004**: Người học không phản hồi trong 3 ngày thì buổi đã điểm danh được tính là đã học.
- **FR-005**: Hoàn thành cần `PAID` và mọi buổi đã được tính là đã học (`sessions_incomplete`).
- **FR-006**: Không hủy được khi một khoản chuyển đang chờ xác nhận (`payment_unresolved`) hoặc một buổi đang chờ người học (`session_unconfirmed`).
- **FR-007**: Tiền cần hoàn = số buổi chưa học × đơn giá. Lớn hơn 0 thì `REFUND_PENDING`, người học xác nhận thì `REFUNDED`. Hệ thống không chuyển tiền.
- **FR-008**: Khách và gia sư tìm được gia sư nhưng không có gì được lưu hay phát đi.
- **FR-009**: Mỗi gia sư ứng tuyển một nhu cầu tối đa một lần, chỉ khi nhu cầu còn hạn và đã khớp với họ.

## Out of scope

Dời lịch từng buổi, phân xử tranh chấp, đối soát ngân hàng tự động, che thông tin liên hệ trong nội dung đăng.
