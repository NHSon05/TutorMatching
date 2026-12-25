# Kế hoạch: Điền nhanh hồ sơ gia sư từ CV

**Kết quả:** gia sư tải CV (PDF, Word, ảnh) ở đầu form hồ sơ, xem thông tin đọc được, chọn ô muốn dùng, rồi sửa và lưu như hiện nay.

## Quyết định mặc định (hãy góp ý nếu muốn đổi)

- Dùng `gemini-3.5-flash-lite` (đổi ngày 2026-12-24 sau khi đo): khoảng $1 cho 1.000 CV một trang. `gemini-3.8-flash` quá tải cả ngày đo nên chưa đo được.
- Không lưu file CV, không ghi nội dung CV vào database hay log; gửi Gemini với `store: false`.
- AI chỉ gợi ý. Ô gia sư đã nhập không bị ghi đè nếu gia sư không chọn.
- Không điền học phí, ảnh đại diện, khu vực, hình thức dạy và file chứng chỉ.

## Bước 1: Đo thử bằng CV giả (làm trước, quyết định có đi tiếp không)

- Cho `run_trial.py` đọc key từ `backend/.env` (key của bạn đang ở đó, script hiện chỉ tìm `.env` ở thư mục gốc).
- Chạy 2 CV để kiểm tra kết nối, rồi chạy đủ 24 CV.
- Đi tiếp khi: họ tên, số điện thoại, trường đúng từ 95%; ô bịa dưới 1%; 95% số lần xong trong 15 giây.
- Không đạt thì chỉnh prompt và đo lại, chưa viết tính năng.
- **Kết quả: đạt.** Chi tiết ở `research.md` mục R9.

## Bước 2: Đặc tả

- Viết `spec.md`, `plan.md`, `tasks.md` trong `specs/012-cv-autofill/`. SRS chưa rõ có tính năng này không, nên kiểm tra và ghi yêu cầu thay đổi nếu thiếu.

## Bước 3: Backend

- Thêm `POST /api/v1/tutor/onboarding/cv-extract`, chỉ cho gia sư có hồ sơ còn sửa được, và bắt buộc có xác nhận đồng ý gửi CV cho dịch vụ AI.
- Kiểm tra file: tối đa 10 MB, đúng chữ ký file thật, Word không phình quá lớn khi giải nén, PDF tối đa 5 trang (cần thêm thư viện PdfPig để đếm trang).
- Interface `ICvExtractor` ở Application, phần gọi Gemini ở Infrastructure bằng `HttpClient`; quá 30 giây thì dừng.
- Kiểm tra lại mọi giá trị AI trả về: độ dài, ngày sinh, và môn/cấp học phải khớp danh mục trong database.
- Giới hạn 5 lần/ngày/tài khoản bằng Redis sẵn có. Chưa cấu hình key thì tính năng tự ẩn.

## Bước 4: Giao diện

- Thẻ "Điền nhanh từ CV" ở đầu `TutorOnboardingWizard`, có ô đồng ý không tick sẵn, dùng lại `file-upload` và `dialog` sẵn có.
- Hộp thoại so sánh "Đang có / Từ CV" cho từng ô; ô trống được chọn sẵn. Giá trị mặc định của form tính là ô trống.
- Lỗi, quá giờ hoặc hết lượt: báo rõ và vẫn nhập tay bình thường.

## Bước 5: Kiểm tra và đưa lên

- Test backend với Gemini giả lập (file sai, hết lượt, quá giờ, AI trả dữ liệu sai, không lộ nội dung CV trong log); test giao diện cho việc không ghi đè; thử thật trên trình duyệt với CV giả.
- Trước khi mở cho người dùng thật: bạn bật gói Gemini trả phí, đặt trần chi tiêu, thêm `GEMINI_API_KEY` trên Render, và kiểm tra Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 về gửi dữ liệu ra nước ngoài.
- Chỉ commit, push hoặc merge vào `main` khi bạn yêu cầu, vì `main` tự deploy production.
