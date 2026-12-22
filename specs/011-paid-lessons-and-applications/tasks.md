# Tasks: 011

- [x] T001 Domain: buổi học, tài khoản ngân hàng, hoàn tiền, ứng tuyển. Bằng chứng: Domain unit 145/145.
- [x] T002 API + migration cho thanh toán hai bên, buổi học, hoàn tiền. Bằng chứng: `HireSessionEndpointTests`, `HirePaymentEndpointTests`, `CloseHireRequestTests`.
- [x] T003 Tổng quan gia sư và tài khoản ngân hàng. Bằng chứng: `HireSessionEndpointTests`, `TutorMatchingProfileApiTests`.
- [x] T004 Đăng nhu cầu cần đăng nhập, ứng tuyển, xem gia sư ứng tuyển. Bằng chứng: `TutorMatchingProfileApiTests`, `PublicTutorDemandMatchApiTests`, `TutorMatchedPostsSseTests`.
- [x] T005 Giao diện cho T002–T004. Bằng chứng: Vitest 364/364, tsc/eslint sạch, `next build` đạt.
- [x] T006 Kiểm tra cuối (2026-12-22): API integration 348/348; Playwright `hire-payment-and-review` và `public-demand-matching-stream` đạt trên database tạm.
- [x] T007 Database phát triển (`localhost:5433`) đã ở migration `20261221180920` (2026-12-22); 5 yêu cầu thuê cũ còn nguyên.
- [x] T008 Báo cáo: `docs/report/BaoCao_PBL3_Edora_TutorMatching_capnhat.docx` và `docs/report/diagrams` theo ADR-017. Bằng chứng: kiểm tra cấu trúc docx đạt, xem bản kết xuất.
- [x] T009 Dữ liệu mẫu một lớp đang học; gia sư chưa lưu cấu hình nhận lớp được khớp theo hồ sơ. Bằng chứng: `SeedCreatesOneClassInProgressThatBothSidesCanContinue`, API integration 349/349.
