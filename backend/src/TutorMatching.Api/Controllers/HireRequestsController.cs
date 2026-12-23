using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TutorMatching.Api.Errors;
using TutorMatching.Application.Hiring;

namespace TutorMatching.Api.Controllers;

[ApiController, Authorize, Route("hire-requests")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[ProducesResponseType(typeof(ProblemDetails), 400, "application/problem+json")]
[ProducesResponseType(typeof(ProblemDetails), 401, "application/problem+json")]
[ProducesResponseType(typeof(ProblemDetails), 403, "application/problem+json")]
[ProducesResponseType(typeof(ProblemDetails), 404, "application/problem+json")]
[ProducesResponseType(typeof(ProblemDetails), 409, "application/problem+json")]
[ProducesResponseType(typeof(ProblemDetails), 500, "application/problem+json")]
public sealed class HireRequestsController(
    CreateHireRequest create,
    RespondToHireRequest respond,
    NegotiateHireRequest negotiate,
    CloseHireRequest close,
    PayHireRequest pay,
    ReviewHireRequest review,
    TrackHireSessions sessions,
    IHireRequestQueries queries) : ControllerBase
{
    [HttpGet, Authorize(Roles = "LEARNER,TUTOR")]
    [ProducesResponseType(typeof(HirePage), 200, "application/json")]
    public Task<IActionResult> List([FromQuery] string? status, [FromQuery] string? cursor, CancellationToken ct,
        [FromQuery, Range(1, 100)] int pageSize = 20) => Run(() => queries.ListAsync(status, cursor, pageSize, ct));

    [HttpGet("{id:guid}"), Authorize(Roles = "LEARNER,TUTOR")]
    [ProducesResponseType(typeof(HireDetail), 200, "application/json")]
    public Task<IActionResult> Detail(Guid id, CancellationToken ct) => Run(() => queries.DetailAsync(id, ct));

    [HttpGet("{id:guid}/payments"), Authorize(Roles = "LEARNER,TUTOR")]
    [ProducesResponseType(typeof(HirePaymentsResponse), 200, "application/json")]
    public Task<IActionResult> Payments(Guid id, CancellationToken ct) => Run(() => queries.PaymentsAsync(id, ct));

    [HttpPost("{id:guid}/payments"), Authorize(Roles = "LEARNER,TUTOR")]
    [ProducesResponseType(typeof(HirePaymentDto), 201, "application/json")]
    public async Task<IActionResult> CreatePayment(
        Guid id,
        [FromHeader(Name = "Idempotency-Key"), Required] string? idempotencyKey,
        CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        if (!Guid.TryParse(idempotencyKey, out var key) || key == Guid.Empty)
        {
            return Failure(400, "invalid_idempotency_key", new Dictionary<string, string[]>
            {
                ["idempotencyKey"] = ["Cần mã UUID hợp lệ."]
            });
        }

        try
        {
            var payment = await pay.CreateAsync(id, key, ct);
            return StatusCode(201, payment);
        }
        catch (HireValidationException e)
        {
            return Failure(400, "validation_failed", e.Errors);
        }
        catch (HireStoreException e)
        {
            return Failure(e.Code switch { "unauthorized" => 401, "forbidden" => 403, "not_found" => 404, _ => 409 }, e.Code);
        }
    }

    [HttpPost("{id:guid}/payments/{paymentId:guid}/confirm"), Authorize(Roles = "LEARNER")]
    [ProducesResponseType(typeof(HirePaymentDto), 200, "application/json")]
    public Task<IActionResult> ConfirmPayment(Guid id, Guid paymentId, CancellationToken ct) =>
        Run(() => pay.ReportTransferAsync(id, paymentId, ct));

    [HttpPost("{id:guid}/payments/{paymentId:guid}/receipt"), Authorize(Roles = "TUTOR")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HirePaymentDto), 200, "application/json")]
    public Task<IActionResult> ResolveTransfer(Guid id, Guid paymentId, ResolveTransferCommand command, CancellationToken ct) =>
        Run(() => pay.ResolveTransferAsync(id, paymentId, command.Received, ct));

    [HttpPost("{id:guid}/refund-confirmation"), Authorize(Roles = "LEARNER")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> ConfirmRefund(Guid id, CancellationToken ct) => Run(() => sessions.ConfirmRefundAsync(id, ct));

    [HttpPost("{id:guid}/sessions"), Authorize(Roles = "TUTOR")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> AddSession(Guid id, AddHireSessionCommand command, CancellationToken ct) =>
        Run(() => sessions.AddAsync(id, command, ct));

    [HttpDelete("{id:guid}/sessions/{sessionId:guid}"), Authorize(Roles = "TUTOR")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> RemoveSession(Guid id, Guid sessionId, CancellationToken ct) =>
        Run(() => sessions.RemoveAsync(id, sessionId, ct));

    [HttpPost("{id:guid}/sessions/{sessionId:guid}/taught"), Authorize(Roles = "TUTOR")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> MarkSessionTaught(Guid id, Guid sessionId, CancellationToken ct) =>
        Run(() => sessions.MarkTaughtAsync(id, sessionId, ct));

    [HttpPost("{id:guid}/sessions/{sessionId:guid}/confirmation"), Authorize(Roles = "LEARNER")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> ConfirmSession(Guid id, Guid sessionId, ConfirmHireSessionCommand command, CancellationToken ct) =>
        Run(() => sessions.ConfirmAsync(id, sessionId, command.Attended, ct));

    [HttpPost("{id:guid}/payments/cash-confirmation"), Authorize(Roles = "TUTOR")]
    [ProducesResponseType(typeof(HirePaymentDto), 200, "application/json")]
    public Task<IActionResult> ConfirmCashPayment(Guid id, CancellationToken ct) =>
        Run(() => pay.ConfirmCashAsync(id, ct));

    [HttpPost("{id:guid}/review"), Authorize(Roles = "LEARNER")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireReviewDto), 201, "application/json")]
    public async Task<IActionResult> SubmitReview(Guid id, SubmitHireReviewCommand command, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        try
        {
            var submitted = await review.SubmitAsync(id, command, ct);
            return StatusCode(201, submitted);
        }
        catch (HireValidationException e)
        {
            return Failure(400, "validation_failed", e.Errors);
        }
        catch (HireStoreException e)
        {
            return Failure(e.Code switch { "unauthorized" => 401, "forbidden" => 403, "not_found" => 404, _ => 409 }, e.Code);
        }
    }

    [HttpPost("{id:guid}/review/reply"), Authorize(Roles = "TUTOR")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireReviewDto), 200, "application/json")]
    public Task<IActionResult> ReplyReview(Guid id, ReplyHireReviewCommand command, CancellationToken ct) =>
        Run(() => review.ReplyAsync(id, command, ct));

    [HttpPost("{id:guid}/accept"), Authorize(Roles = "LEARNER,TUTOR")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> Accept(Guid id, AcceptHireRequestCommand command, CancellationToken ct) => Run(() => respond.AcceptAsync(id, command, ct));

    [HttpPost("{id:guid}/reject"), Authorize(Roles = "TUTOR")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> Reject(Guid id, RejectHireRequestCommand command, CancellationToken ct) => Run(() => respond.RejectAsync(id, command, ct));

    [HttpPost("{id:guid}/proposals"), Authorize(Roles = "LEARNER,TUTOR")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> Propose(Guid id, ProposeHireRequestCommand command, CancellationToken ct) => Run(() => negotiate.ExecuteAsync(id, command, ct));

    [HttpPost("{id:guid}/cancel"), Authorize(Roles = "LEARNER,TUTOR")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> Cancel(Guid id, CloseHireRequestCommand command, CancellationToken ct) => Run(() => close.CancelAsync(id, command, ct));

    [HttpPost("{id:guid}/complete"), Authorize(Roles = "LEARNER,TUTOR")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireResult), 200, "application/json")]
    public Task<IActionResult> Complete(Guid id, CloseHireRequestCommand command, CancellationToken ct) => Run(() => close.CompleteAsync(id, command, ct));

    private async Task<IActionResult> Run<T>(Func<Task<T>> action)
    {
        Response.Headers.CacheControl = "no-store";
        try { return Ok(await action()); }
        catch (HireValidationException e) { return Failure(400, "validation_failed", e.Errors); }
        catch (HireStoreException e)
        {
            return Failure(e.Code switch { "unauthorized" => 401, "forbidden" => 403, "not_found" => 404, _ => 409 }, e.Code);
        }
    }

    [HttpPost, Authorize(Roles = "LEARNER")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(HireCreated), 201, "application/json")]
    [ProducesResponseType(typeof(ProblemDetails), 400, "application/problem+json")]
    [ProducesResponseType(typeof(ProblemDetails), 401, "application/problem+json")]
    [ProducesResponseType(typeof(ProblemDetails), 403, "application/problem+json")]
    [ProducesResponseType(typeof(ProblemDetails), 404, "application/problem+json")]
    [ProducesResponseType(typeof(ProblemDetails), 409, "application/problem+json")]
    [ProducesResponseType(typeof(ProblemDetails), 500, "application/problem+json")]
    public async Task<IActionResult> Post(CreateHireRequestCommand command, [FromHeader(Name = "Idempotency-Key"), Required] string? idempotencyKey, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        if (!Guid.TryParse(idempotencyKey, out var key) || key == Guid.Empty)
            return Failure(400, "invalid_idempotency_key", new Dictionary<string, string[]> { ["idempotencyKey"] = ["Cần mã UUID hợp lệ."] });
        try
        {
            var result = await create.ExecuteAsync(command, key, ct);
            return StatusCode(201, new HireCreated { Id = result.Id, Version = result.Version,
                Status = result.Status, ConversationId = result.ConversationId });
        }
        catch (HireValidationException e) { return Failure(400, "validation_failed", e.Errors); }
        catch (HireStoreException e)
        {
            return Failure(e.Code switch { "unauthorized" => 401, "forbidden" => 403, "not_found" => 404, _ => 409 }, e.Code);
        }
    }
    private IActionResult Failure(int status, string code, IReadOnlyDictionary<string, string[]>? errors = null)
    {
        var problem = ApiProblems.Create(HttpContext, status, code switch
        {
            "schedule_busy" => "Gia sư đã có lịch dạy vào khung giờ này. Vui lòng chọn khung giờ khác.",
            "tutor_bank_missing" => "Gia sư chưa khai báo tài khoản ngân hàng nên chưa thể tạo mã chuyển khoản. Gia sư cần cập nhật tài khoản trong trang Hồ sơ.",
            "bill_not_issued" => "Gia sư chưa tạo mã thanh toán cho các buổi đã học.",
            "nothing_to_bill" => "Chưa có buổi nào đã điểm danh mà chưa thanh toán.",
            "payment_unresolved" => "Khoản chuyển khoản đang chờ gia sư xác nhận. Vui lòng đợi gia sư xác nhận trước khi tiếp tục.",
            "payment_required" => "Cần hoàn tất thanh toán học phí trước.",
            "sessions_incomplete" => "Chưa thể hoàn tất: cần ít nhất một buổi đã học và không còn buổi nào chưa kết thúc hoặc chưa điểm danh.",
            "session_unconfirmed" => "Còn buổi học đã kết thúc mà học viên chưa điểm danh. Hãy xử lý các buổi này trước khi hủy.",
            "session_unmarked" => "Có buổi học vừa diễn ra mà gia sư chưa xác nhận kết thúc. Hãy đợi gia sư xác nhận, hoặc hủy sau 3 ngày kể từ giờ kết thúc của buổi học.",
            "session_not_started" => "Buổi học chưa bắt đầu nên chưa thể xác nhận kết thúc.",
            "session_invalid" => "Buổi học phải từ ngày gia sư nhận lớp trở đi và kết thúc trong cùng ngày.",
            "session_overlap" => "Đã có buổi học khác trùng thời gian này.",
            "sessions_exhausted" => "Đã tạo đủ số buổi của khóa học.",
            _ when status == 409 => "Yêu cầu, giá hoặc lịch đã thay đổi, hoặc mã gửi đã được dùng. Vui lòng tải lại và kiểm tra trước khi tiếp tục.",
            _ => "Không thể thực hiện thao tác. Vui lòng kiểm tra dữ liệu và quyền truy cập.",
        });
        problem.Extensions["code"] = code;
        if (errors is not null) problem.Extensions["errors"] = errors;
        return ApiProblems.ToResult(problem);
    }
}
