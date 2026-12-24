# Research: Tự điền hồ sơ gia sư từ CV (OCR)

Ngày: 2026-12-24. Trạng thái: nghiên cứu, chưa có code. Giá và giới hạn lấy từ trang chính thức
trong ngày, trừ chỗ ghi khác.

## R1. Hiện trạng dự án

- Form đích là wizard 6 bước (`frontend/src/components/tutor/onboarding/`), lưu qua
  `PUT` draft của `TutorOnboardingController`. Dữ liệu đích: `ITutorOnboardingService.cs`.
- Upload chứng chỉ đã nhận JPG/PNG/WEBP/PDF tối đa 10 MB, nhưng chỉ kiểm tra đuôi file.
- File upload nằm trong `wwwroot/uploads` và được phục vụ bằng static files, nên ai có link đều mở
  được. CV không được lưu theo đường này.
- Có port `ILlmEntityExtractor` cho nhu cầu tìm gia sư, nhưng production đang dùng
  `NoOpLlmEntityExtractor`. Dự án chưa tích hợp nhà cung cấp AI nào, chưa có API key.

## R2. Hướng kỹ thuật

- **Đề xuất**: gửi file thẳng cho model AI đọc được ảnh/PDF, nhận về JSON theo schema cố định.
- **Lý do**: việc khó không chỉ là đọc chữ mà là hiểu chữ đó thuộc trường nào. CV có bố cục tự do,
  nhiều cột. OCR thuần chỉ trả về chữ, vẫn cần thêm một bước AI hoặc bộ luật để tách trường.

| Phương án                        | Ảnh/PDF scan                                                        | DOCX                | Trả về đúng trường | Nhận xét                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------- | ------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Claude Haiku 5.5                 | Có                                                                  | Phải tách chữ trước | Có                 | Rẻ nhất trong nhóm AI đã tra                                                                                        |
| Gemini 3.8 Flash                 | Có                                                                  | Có                  | Có                 | Đỡ việc xử lý DOCX, giá cao hơn                                                                                     |
| Google Cloud Vision              | Có, chữ in tiếng Việt được hỗ trợ; viết tay còn thử nghiệm          | Không xét           | Không              | Cần thêm bước tách trường                                                                                           |
| Azure Document Intelligence Read | Có, chữ in tiếng Việt; viết tay tiếng Việt không có trong danh sách | Không xét           | Không              | Cần thêm bước tách trường                                                                                           |
| Tesseract / PaddleOCR tự chạy    | Có                                                                  | Không               | Không              | Không gửi dữ liệu ra ngoài, nhưng phải tự vận hành. Khảo sát 2025 đánh giá Tesseract còn hạn chế với dấu tiếng Việt |

## R3. Chi phí ước tính

Giả định: CV 2 trang, 2.000 token đầu ra (gồm cả phần model suy nghĩ), 1.500 token prompt và schema.

| Model               | Giá vào / ra (1 triệu token)                            | Token vào                      | 1.000 CV                                |
| ------------------- | ------------------------------------------------------- | ------------------------------ | --------------------------------------- |
| `claude-haiku-5-5`  | $0.10 / $0.50                                           | ~10.600 (mức cao: 4.568/trang) | ~$2                                     |
| `gemini-3.8-flash`  | $1.50 / $7.50 từ 01/01/2027                             | ~2.600 (560/trang)             | ~$19                                    |
| Google Cloud Vision | $1.50 / 1.000 trang, 1.000 trang đầu mỗi tháng miễn phí |                                | ~$1,5 đến $3, chưa gồm bước tách trường |

Đây là phép tính trên giấy. Cần đo token thật khi thử nghiệm.

## R4. Chọn nhà cung cấp

- **Đề xuất**: thử `claude-haiku-5-5` trước, so với `gemini-3.8-flash` trên cùng bộ CV.
- **Chưa biết**: chưa tìm thấy benchmark độc lập nào so các model này trên CV tiếng Việt. Người viết
  nghiên cứu là model của Anthropic, nên càng cần quyết định bằng số đo ở R8 thay vì bằng đề xuất này.
- **Không dùng gói Gemini miễn phí với CV thật**: điều khoản cho phép dùng nội dung để cải thiện sản
  phẩm, có thể có người đọc, và yêu cầu không gửi thông tin cá nhân. Gói trả phí thì không dùng nội
  dung để cải thiện sản phẩm.
- Gemini Interactions API mặc định lưu yêu cầu và kết quả (55 ngày ở gói trả phí, 1 ngày ở gói miễn
  phí). Phải gửi `store: false`.
- Điều khoản thương mại của Anthropic không cho phép họ huấn luyện model trên nội dung khách hàng gửi.
  Thời gian lưu mặc định chưa xác minh được.

## R5. Ánh xạ trường

| Trường                                            | Từ CV             | Ghi chú                                                  |
| ------------------------------------------------- | ----------------- | -------------------------------------------------------- |
| Họ tên, ngày sinh, số điện thoại                  | Có                | Ngày kiểu 03/04/2001 hiểu là ngày/tháng                  |
| Ngôn ngữ, trường, bằng cấp, chuyên ngành, năm học | Có                |                                                          |
| Môn dạy                                           | Gợi ý             | Phải khớp danh mục môn trong DB; không khớp thì bỏ trống |
| Cấp học dạy                                       | Gợi ý             | Chỉ khi CV ghi rõ                                        |
| Tên chứng chỉ, nơi cấp, năm                       | Có                | Gia sư vẫn phải tự tải file minh chứng                   |
| Giới thiệu, kinh nghiệm, thành tích               | Có                | Lấy theo CV, không viết thêm                             |
| Phương pháp giảng dạy                             | Chỉ khi CV có ghi |                                                          |
| Học phí, ảnh đại diện, tỉnh/quận, hình thức dạy   | Không             | Gia sư tự nhập                                           |

## R6. Luồng đề xuất

1. Đầu wizard có nút "Điền nhanh từ CV", không bắt buộc. Nhận PDF, DOCX, JPG, PNG, WEBP; tối đa 10 MB,
   5 trang.
2. Gia sư đồng ý cho gửi CV tới dịch vụ AI bên ngoài. Ô này không tick sẵn.
3. `POST /api/v1/tutor/onboarding/cv-extract` đọc file trong bộ nhớ, gọi AI, trả gợi ý. Không lưu file,
   không ghi DB, không ghi nội dung CV vào log.
4. Màn hình so sánh "đang có / từ CV". Trường trống được chọn sẵn; trường đã nhập không bị ghi đè nếu
   gia sư không chọn. Giá trị mặc định của form (1 năm kinh nghiệm, "Đang học") không tính là đã nhập.
5. Gia sư bấm áp dụng, dữ liệu vào form, rồi qua kiểm tra và lưu nháp như hiện nay.
6. Lỗi, quá giờ hoặc không đọc được thì báo rõ và cho nhập tay như cũ.

## R7. Rủi ro và cách chặn

- **AI đoán bừa**: trường không thấy phải trả `null`; luôn có bước gia sư duyệt.
- **CV chứa câu lệnh cho AI**: coi nội dung CV là dữ liệu, không cho model dùng công cụ, kiểm tra lại
  mọi trường ở backend (độ dài, ngày, danh mục).
- **File giả đuôi, DOCX nén quá lớn, PDF có mật khẩu**: kiểm tra chữ ký file, giới hạn dung lượng sau
  giải nén và số trang.
- **Lạm dụng tốn tiền**: giới hạn theo tài khoản, đề xuất 5 lần/ngày, thêm trần chi tiêu ở nhà cung cấp.
- **Dữ liệu cá nhân**: Luật 91/2025/QH15 có hiệu lực từ 01/01/2026. Gửi CV tới AI nước ngoài có thể
  thuộc diện chuyển dữ liệu ra nước ngoài. Mới đọc bản tóm tắt của hãng luật, chưa đọc được văn bản
  luật; cần kiểm tra trước khi mở cho người dùng thật.

## R8. Thử nghiệm trước khi xây

- 20 đến 30 CV giả hoặc có sự đồng ý: PDF chữ, PDF scan, ảnh chụp nghiêng, DOCX, bố cục 2 cột.
- Đo: tỉ lệ đúng từng trường, số trường bịa ra, thời gian, token.
- Ngưỡng đề xuất: họ tên, số điện thoại, trường học đúng từ 95%; trường bịa dưới 1%; 95% số lần xong
  trong 15 giây.
- Bộ thử nằm ở `trial/`: `python3 make_cvs.py` sinh 24 CV giả, `python3 run_trial.py` gọi hai model và
  ghi `trial/results/report.md`. Key đọc từ biến môi trường hoặc `.env` ở gốc repo:
  `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`.
- Sau đó mới viết `spec.md`, `plan.md`, `tasks.md`.

## R9. Kết quả đo (2026-12-24)

`gemini-3.5-flash-lite`, 24/24 CV giả, key gói miễn phí:

- Họ tên, số điện thoại, trường: 24/24. Toàn bộ: 99,5% số trường đúng, 0,3% bịa (1/384).
- Thời gian mỗi lần gọi: giữa 2,1 giây, chậm nhất 3,9 giây. Trung bình 950 token vào, 269 token ra.
- Không làm theo câu lệnh chèn trong CV, không lấy nhầm số điện thoại người tham chiếu.
- Sai 2 chỗ: `degree` "Bác sĩ" trả `null` (cv18); đưa một dòng kinh nghiệm vào `teachingMethodology` (cv22).
- Lần đo đầu chỉ xong 15/24 vì vượt 15 lần/phút của gói miễn phí. Prompt được sửa một lần (làm rõ
  `degree`) rồi đo lại trên cùng bộ CV, nên con số trên có phần lạc quan.
- `gemini-3.8-flash`: mọi lần gọi đều treo hoặc trả 503, chưa có số liệu. Claude chưa đo vì chưa có key.
- **Quyết định**: dùng `gemini-3.5-flash-lite`. Giá $0.30 / $2.50 cho 1 triệu token cần xem lại trên trang
  giá trước khi bật trả phí.
- **Chưa đại diện**: 8 hồ sơ gốc, một trang, bố cục gọn, tiếng Việt. Chưa có CV thật, CV tiếng Anh, viết tay.

## Nguồn

- https://platform.claude.com/docs/en/models/haiku-5-5/overview
- https://platform.claude.com/docs/en/build-with-claude/pdf-support
- https://www.anthropic.com/legal/commercial-terms
- https://aistudio.google.com/docs/pricing
- https://aistudio.google.com/docs/document-processing
- https://aistudio.google.com/docs/terms
- https://docs.cloud.google.com/vision/docs/languages
- https://cloud.google.com/vision/pricing
- https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/language-support/ocr
- https://arxiv.org/html/2506.05061v1 (khảo sát OCR tiếng Việt)
- https://gvlawyers.com.vn/wp-content/uploads/2025/09/VN_Legal-alert-_Law-on-PDP-2025.pdf
