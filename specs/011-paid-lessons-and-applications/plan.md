# Implementation Plan: 011

- **Domain**: `HireSession` (điều kiện điểm danh/tự xác nhận), `HireRequest` giữ mọi luật chuyển trạng thái, `TutorBankAccount` tạo URL VietQR, `DemandApplication`.
- **Application**: `PayHireRequest`, `TrackHireSessions`, `ITutorWorkspaceService`, `IDemandApplicationService`.
- **Persistence**: migration `AddSessionsRefundsAndDemandApplications` (`hire_sessions`, `demand_applications`, `hire_requests.refund_amount_vnd`, ba cột ngân hàng trên `tutor_profiles`).
- **Tương thích**: yêu cầu cũ (`IsLegacy`) và yêu cầu đã `PAID` nhưng không có buổi giữ luật hoàn thành/hủy cũ; yêu cầu đã chốt nhưng chưa trả tiền được sinh buổi khi xác nhận thanh toán.
- **Frontend**: `HireRequestDetail` + `HireSessionsCard`, `BankAccountForm`, `CompletedProfileDashboard`, `TeachingClassesClient`, `TutorLiveMatchedPostsFeed` + `ApplyToDemandDialog`, `/learner/demands`.

## API (dưới `/api/v1`)

| Method | Endpoint | Quyền |
| :-- | :-- | :-- |
| POST | `/hire-requests/{id}/payments/{paymentId}/confirm` | LEARNER báo đã chuyển |
| POST | `/hire-requests/{id}/payments/{paymentId}/receipt` `{received}` | TUTOR |
| POST | `/hire-requests/{id}/sessions` `{date, startTime}` | TUTOR |
| DELETE | `/hire-requests/{id}/sessions/{sessionId}` | TUTOR |
| POST | `/hire-requests/{id}/sessions/{sessionId}/taught` | TUTOR |
| POST | `/hire-requests/{id}/sessions/{sessionId}/confirmation` `{attended}` | LEARNER |
| POST | `/hire-requests/{id}/refund-confirmation` | LEARNER |
| GET | `/tutor/overview` | TUTOR |
| GET, PUT | `/tutor/bank-account` | TUTOR |
| POST | `/tutors/me/matched-posts/{demandPostId}/application` `{message?}` | TUTOR |
| GET | `/tutor-demands/mine` | LEARNER |
