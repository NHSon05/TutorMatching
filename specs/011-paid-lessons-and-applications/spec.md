# Feature Specification: Buổi học có xác nhận, hoàn tiền và ứng tuyển nhu cầu

**Feature Branch**: `feat/report` | **Created**: 2026-12-22 | **Status**: Implemented

**Input**: Năm lỗ hổng nghiệp vụ trong báo cáo PBL3: tổng quan gia sư dùng số liệu mẫu, người học tự xác nhận thanh toán, không có buổi học, hủy sau thanh toán không nói tới tiền, nhu cầu đăng lên không có ai trả lời được.

## User stories

1. **Tổng quan gia sư (P1)**: gia sư thấy số học sinh, buổi hôm nay, cơ hội mới, yêu cầu chờ phản hồi và việc cần làm, lấy từ dữ liệu của chính họ.
2. **Thanh toán hai bên (P1)**: gia sư khai báo tài khoản ngân hàng; người học báo đã chuyển; chỉ khi gia sư xác nhận đã nhận thì yêu cầu mới `PAID`.
3. **Buổi học (P1)**: gia sư tự tạo từng buổi; người học xác nhận đã học; sau đó gia sư xác nhận hoàn thành. Chỉ buổi đã hoàn thành mới được tính tiền. Thuê theo khóa học thì trả trọn khóa trước khi học. Thuê không theo khóa thì tính theo buổi, không có ngày kết thúc cố định: học trước, gia sư tạo mã thanh toán sau từng buổi hoặc để cộng dồn rồi thu một lần. (Cập nhật 2026-12-24, ADR-018)
4. **Hủy sau thanh toán (P1)**: hệ thống ghi số tiền gia sư cần hoàn; người học xác nhận khi đã nhận.
5. **Nhu cầu và ứng tuyển (P1)**: chỉ người học đã đăng nhập mới đăng được; gia sư khớp nhu cầu ứng tuyển một lần; người học xem gia sư ứng tuyển rồi thuê.

## Functional requirements

- **FR-001**: Không có tài khoản ngân hàng của gia sư thì không tạo được thanh toán chuyển khoản (`tutor_bank_missing`). QR của khoản chưa chuyển luôn theo tài khoản mới nhất.
- **FR-002**: Người học báo chuyển đưa khoản về `AWAITING_CONFIRMATION`. Gia sư trả lời đã nhận (`PAID`) hoặc chưa nhận (`PENDING`).
- **FR-003**: Lớp theo khóa: chỉ tạo được buổi sau khi trả tiền và trong số buổi của khóa (`payment_required`, `sessions_exhausted`). Lớp theo buổi: không giới hạn và không cần trả trước. Buổi học phải từ ngày gia sư nhận lớp trở đi, có thể sớm hơn ngày bắt đầu dự kiến (`session_invalid`), không trùng giờ buổi khác của lớp (`session_overlap`). Giờ kết thúc tính theo thời lượng đã thỏa thuận. Buổi người học chưa xác nhận thì gia sư xóa được. Người học xác nhận được bất cứ lúc nào sau khi buổi được tạo.
- **FR-004**: Gia sư chỉ xác nhận hoàn thành được buổi người học đã xác nhận (`session_not_attended`). Không có tự động xác nhận.
- **FR-005**: Hoàn thành cần không còn nợ học phí (`payment_required`), ít nhất một buổi đã học và mọi buổi đều hoàn thành (`sessions_incomplete`).
- **FR-006**: Không hủy được khi một khoản chuyển đang chờ xác nhận (`payment_unresolved`). Người học không hủy được trong 3 ngày sau một buổi vừa kết thúc mà họ chưa xác nhận (`session_unconfirmed`).
- **FR-007**: Khi hủy hoặc hoàn thành, tiền cần hoàn = (số buổi đã trả − số buổi đã dạy) × đơn giá. Lớn hơn 0 thì `REFUND_PENDING`, người học xác nhận thì `REFUNDED`. Hệ thống không chuyển tiền.
- **FR-010**: Lớp theo buổi: khi có buổi đã học mà chưa trả, gia sư tạo mã VietQR (hoặc xác nhận đã nhận tiền mặt) cho tất cả các buổi đó. Vẫn dạy tiếp được khi mã chưa trả. Mỗi lúc chỉ có một mã chờ thanh toán; gia sư tạo lại thì mã mới cộng dồn các buổi học thêm và thay mã cũ. Người học không tự tạo mã (`bill_not_issued`). Hủy lớp không xóa nợ: gia sư vẫn tạo mã được sau khi hủy.
- **FR-008**: Khách và gia sư tìm được gia sư nhưng không có gì được lưu hay phát đi.
- **FR-009**: Mỗi gia sư ứng tuyển một nhu cầu tối đa một lần, chỉ khi nhu cầu còn hạn và đã khớp với họ.

## Out of scope

Sửa trực tiếp một buổi (xóa rồi tạo lại), phân xử tranh chấp, đối soát ngân hàng tự động, che thông tin liên hệ trong nội dung đăng.
