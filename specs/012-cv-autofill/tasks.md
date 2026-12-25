# Tasks: 012 Điền nhanh hồ sơ gia sư từ CV

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md)

`[P]` = làm song song được. Mỗi task chỉ được đánh dấu xong khi có bằng chứng kiểm tra. Test viết trước hoặc cùng code.

## Giai đoạn 1: Đo thử và đặc tả

- [x] T001 Bộ 24 CV giả và script đo trong `trial/`. Bằng chứng: `run_trial.py --self-check` đạt.
- [x] T002 Đo Gemini. Bằng chứng: `gemini-3.5-flash-lite` 24/24 CV, 99,5% trường đúng, 0,3% bịa, chậm nhất 3,9 giây (R9).
- [x] T003 `spec.md`, `plan.md`, `tasks.md`.
- [ ] T004 Đối chiếu SRS (`docs/Final_SRS_TutorMatch_PBL3.pdf`). Nếu SRS chưa có tính năng này thì ghi yêu cầu thay đổi vào `docs/agent-memory/DECISIONS.md` và dẫn mã yêu cầu trong `spec.md`.

## Giai đoạn 2: Nền tảng backend

- [x] T005 Contract `contracts/openapi.json`: `POST /api/v1/tutor/onboarding/cv-extract` (multipart `file`, `consent`), kết quả và các lỗi 400, 401, 403, 409, 413, 422, 429, 503, 504. Bằng chứng: `contracts/openapi.json` đọc được, mọi lỗi có mã riêng.
- [x] T006 [P] `ICvExtractor` và các record kết quả trong `backend/src/TutorMatching.Application/Tutors/`. Bằng chứng: `ICvExtractor.cs` build đạt; phần gọi Gemini làm ở T009.
- [x] T007 [P] Kiểm tra file: chữ ký thật của PDF/DOCX/JPG/PNG/WEBP, 10 MB, DOCX giới hạn dung lượng sau giải nén, PDF tối đa 5 trang và không mật khẩu (thêm PdfPig). Kèm unit test cho từng loại file sai. Bằng chứng: `CvFileInspectorTests`; 24 CV giả được nhận, PDF có mật khẩu thật bị từ chối.
- [x] T008 Mở rộng bộ đếm Redis (`RedisDeduplicationService`) cho hạn mức 5 lần/ngày/tài khoản, có đường dự phòng trong bộ nhớ như hiện tại. Kèm test lượt thứ 6 bị chặn. Bằng chứng: `CheckDailyLimitAsync_BlocksTheSixthUse_PerActorAndFeature`; toàn bộ test backend: Domain 146, Application 134, API integration 351.

## Giai đoạn 3: US1 - Đọc CV (P1)

- [x] T009 `GeminiCvExtractor` trong `backend/src/TutorMatching.Infrastructure/`: `HttpClient`, `store: false`, schema và prompt lấy từ `trial/run_trial.py`, dừng sau 30 giây, đọc `GEMINI_API_KEY` và tên model từ cấu hình. Test bằng HTTP giả lập: thành công, 429, 503, quá giờ, JSON hỏng. Bằng chứng: `GeminiCvExtractorTests`; gọi Gemini thật bằng 6 CV giả (PDF chữ, PDF 2 cột, PDF scan, JPG, PNG, DOCX): đúng tên, số điện thoại, trường, số năm, môn; 1,4 đến 3,8 giây.
- [x] T010 Handler: kiểm tra quyền sửa hồ sơ, đồng ý, file, hạn mức theo thứ tự đó rồi mới gọi AI. Chuẩn hóa kết quả: độ dài theo `TutorProfileConfiguration`, ngày sinh hợp lệ, năm, môn và cấp học khớp danh mục; giá trị sai thì bỏ trống. Bằng chứng: `ExtractTutorCvHandlerTests`; thứ tự kiểm tra trong `CvExtractEndpointTests`.
- [x] T011 Endpoint trong `TutorOnboardingController`, kèm cờ cho biết tính năng đang bật trong `GET` hồ sơ onboarding. Bằng chứng: cờ `cvAutofillEnabled` ở `GET me` và `PUT draft`; đã thêm vào `specs/002-tutor-discovery/contracts/openapi.json`.
- [x] T012 Integration test với AI giả: chưa đăng nhập, sai vai trò, hồ sơ chờ duyệt, thiếu đồng ý, hết lượt; database không đổi; log không chứa nội dung CV. Bằng chứng: `CvExtractEndpointTests` 7/7; toàn bộ test backend: Domain 146, Application 153, API integration 358.

**Checkpoint US1**: gọi API bằng CV giả trả đúng trường, toàn bộ test backend đạt.

## Giai đoạn 4: US2 - Chọn và áp dụng (P1)

- [x] T013 Hàm `extractTutorCv` và kiểu dữ liệu trong `frontend/src/lib/api/tutor-onboarding.ts`. Bằng chứng: `extractTutorCv`, `CvSuggestions`.
- [x] T014 [P] Hàm thuần ghép dữ liệu CV vào form trong `frontend/src/components/tutor/onboarding/`: chỉ lấy ô được chọn, coi giá trị mặc định là ô trống, môn và cấp học vào `discovery`. Kèm unit test không ghi đè ô đã nhập. Bằng chứng: `cv-fill.ts`; `tests/cv-fill.test.ts` 6/6.
- [x] T015 Thẻ "Điền nhanh từ CV" và hộp thoại so sánh "Đang có / Từ CV", dùng `FileUpload`, `Dialog`, `Checkbox` sẵn có. Đóng hộp thoại thì xóa file và kết quả khỏi bộ nhớ. Bằng chứng: `CvAutofill.tsx`; test đóng hộp thoại trong `tests/cv-autofill.test.tsx`.
- [x] T016 Gắn vào `TutorOnboardingWizard.tsx`; ẩn khi hồ sơ không sửa được hoặc tính năng tắt. Test giao diện: chưa đồng ý thì không gửi được; áp dụng rồi lưu nháp đúng dữ liệu. Bằng chứng: `tests/cv-autofill.test.tsx` 6/6; Vitest 384/384. Chạy trên Chrome với Gemini thật và database tạm: 1280px (PDF 2 cột) và 375px (JPG), lưu nháp đúng dữ liệu.

**Checkpoint US2**: đi hết luồng trên trình duyệt, máy tính và điện thoại.

## Giai đoạn 5: US3 - Khi không đọc được (P2)

- [x] T017 Thông báo riêng cho file sai, hết lượt, quá giờ, dịch vụ bận; form giữ nguyên dữ liệu. Kèm test từng trường hợp. Bằng chứng: `tests/cv-autofill.test.tsx` 13/13 (file có mật khẩu, quá lớn, hết lượt, quá giờ, dịch vụ bận, mất mạng, CV không có gì mới); `CvExtractEndpointTests` 7/7 kiểm tra câu báo lỗi của server; Vitest 391/391.

## Giai đoạn 6: Kiểm tra cuối

- [x] T018 Chạy toàn bộ test backend và frontend, tsc, ESLint, build production. Bằng chứng: 2026-12-25: Domain 146, Application 153, API integration 358 (139+117+102), Vitest 395; tsc, ESLint, build production sạch (build trên bản sao của thư mục làm việc).
- [x] T019 Thử thật bằng CV giả qua giao diện cho đủ 5 loại file, xem trên trình duyệt. Bằng chứng: bản build production, API và database tạm, Gemini thật: PDF chữ, PDF scan, JPG, PNG, DOCX đều đúng tên, số điện thoại, trường, môn, 1,3 đến 5,4 giây. File có mật khẩu bị từ chối và không mất lượt; lần thứ 6 báo hết lượt; đóng hộp thoại thì hồ sơ không đổi. Chưa thử WEBP.
- [x] T020 Cập nhật `backend/.env.example`, `render.yaml` (`GEMINI_API_KEY`, `sync: false`), `docs/PROJECT-MAP.md`, `docs/agent-memory/`. Bằng chứng: đã cập nhật; thêm `README.md` và ADR-019.

## Trước khi mở cho người dùng thật (chủ dự án làm)

- [ ] T021 Bật gói Gemini trả phí và đặt trần chi tiêu. Key hiện tại là gói miễn phí: Google được dùng nội dung gửi lên, và chỉ cho 15 lần/phút.
- [ ] T022 Kiểm tra Luật 91/2025/QH15 về gửi dữ liệu cá nhân ra nước ngoài; duyệt câu chữ xin đồng ý.
- [ ] T023 Thêm `GEMINI_API_KEY` trên Render, chỉ sau T021 và T022.

## Thứ tự

T004 → T005 → (T006, T007 song song) → T008 → T009 → T010 → T011 → T012 → T013 → (T014 song song với T015) → T016 → T017 → T018 → T019 → T020.
