using TutorMatching.Application.Abstractions;
using TutorMatching.Domain.Hiring;
using TutorMatching.Domain.Tutors;
using TutorMatching.Domain.Users;

namespace TutorMatching.Application.Hiring;

public sealed class PayHireRequest(IHireRequestStore store, ICurrentUser user, IClock clock)
{
    /// <summary>Learner: pay for the course, or open the tutor's bill. Tutor: issue (or reopen) the bill of a per-lesson class.</summary>
    public async Task<HirePaymentDto> CreateAsync(Guid requestId, Guid idempotencyKey, CancellationToken ct)
    {
        if (user.UserId is not { } actor) throw new HireStoreException("unauthorized");
        if (user.Role is not (AccountRole.LEARNER or AccountRole.TUTOR)) throw new HireStoreException("forbidden");

        HirePayment? result = null;
        HireRequest? updatedRequest = null;
        await store.ExecuteAsync(
            new(actor, Guid.Empty, Guid.Empty, RequestId: requestId, RequireOffering: false, RequireExpectedVersion: false),
            async (session, token) =>
            {
                var request = session.Request ?? throw new HireStoreException("not_found");
                var isLearner = request.RequesterUserId == actor;
                if (!isLearner && !(actor == session.Offering.TutorUserId && request.BillsPerLesson))
                    throw new HireStoreException("forbidden");
                updatedRequest = request;

                var existing = await session.FindPaymentByIdempotencyAsync(idempotencyKey, token);
                if (existing is not null)
                {
                    if (existing.HireRequestId != requestId)
                    {
                        throw new HireStoreException("idempotency_conflict");
                    }

                    RefreshQr(existing, session.Offering.BankAccount);
                    result = existing;
                    return;
                }

                // Reuse the outstanding checkout instead of opening a second PENDING payment.
                var pending = request.PaymentStatusCode == "PENDING"
                    ? await session.FindPendingPaymentAsync(token)
                    : null;
                var hasMoreToBill = !isLearner && pending?.BillingSessions < request.UnpaidLessons;
                if (pending is not null && !hasMoreToBill)
                {
                    RefreshQr(pending, session.Offering.BankAccount);
                    result = pending;
                    return;
                }

                var now = clock.UtcNow;
                try
                {
                    var payment = isLearner
                        ? request.InitiatePayment(actor, idempotencyKey, session.Offering.BankAccount, now, session.Offering.CourseSessionCount)
                        : request.IssueBill(actor, session.Offering.TutorUserId, idempotencyKey, session.Offering.BankAccount, now);
                    session.AddPayment(payment);
                    if (!isLearner)
                        session.NotifyOtherParticipant("HIRE_PAYMENT_UPDATED",
                            $"Gia sư đã tạo mã thanh toán {payment.BillingSessions} buổi học.", now);
                    result = payment;
                }
                catch (HireRuleException e)
                {
                    throw new HireStoreException(e.Code);
                }
            },
            ct);

        // Read the version after commit: SaveChanges rotates HireRequest.Version.
        return Map(result!, updatedRequest?.Version);
    }

    /// <summary>Learner: "I sent the transfer". The money counts as paid only after the tutor confirms receipt.</summary>
    public Task<HirePaymentDto> ReportTransferAsync(Guid requestId, Guid paymentId, CancellationToken ct) =>
        UpdateTransferAsync(requestId, paymentId, AccountRole.LEARNER, (request, payment, actor, _, now) =>
            (request.ReportTransfer(payment, actor, now), "HIRE_PAYMENT_UPDATED",
                "Học viên báo đã chuyển khoản học phí. Vui lòng kiểm tra tài khoản và xác nhận."), ct);

    public Task<HirePaymentDto> ResolveTransferAsync(Guid requestId, Guid paymentId, bool received, CancellationToken ct) =>
        UpdateTransferAsync(requestId, paymentId, AccountRole.TUTOR, (request, payment, actor, tutor, now) =>
            (request.ResolveTransfer(payment, actor, tutor, received, now),
                received ? "HIRE_PAYMENT_COMPLETED" : "HIRE_PAYMENT_UPDATED",
                received ? "Gia sư đã xác nhận nhận được học phí."
                    : "Gia sư báo chưa nhận được học phí. Vui lòng kiểm tra lại giao dịch chuyển khoản."), ct);

    private async Task<HirePaymentDto> UpdateTransferAsync(Guid requestId, Guid paymentId, AccountRole role,
        Func<HireRequest, HirePayment, Guid, Guid, DateTimeOffset, (RequestStatusHistory History, string Type, string Title)> update,
        CancellationToken ct)
    {
        if (user.UserId is not { } actor) throw new HireStoreException("unauthorized");
        if (user.Role != role) throw new HireStoreException("forbidden");

        HirePayment? result = null;
        HireRequest? updatedRequest = null;
        await store.ExecuteAsync(
            new(actor, Guid.Empty, Guid.Empty, RequestId: requestId, RequireOffering: false, RequireExpectedVersion: false),
            async (session, token) =>
            {
                updatedRequest = session.Request ?? throw new HireStoreException("not_found");
                result = await session.FindPaymentByIdAsync(paymentId, token) ?? throw new HireStoreException("not_found");
                var now = clock.UtcNow;
                try
                {
                    var (history, type, title) = update(updatedRequest, result, actor, session.Offering.TutorUserId, now);
                    session.AddStatusEvent(history);
                    session.NotifyOtherParticipant(type, title, now);
                }
                catch (HireRuleException e)
                {
                    throw new HireStoreException(e.Code);
                }
            },
            ct);

        return Map(result!, updatedRequest!.Version);
    }

    // An open checkout must always point at the tutor's current account.
    private static void RefreshQr(HirePayment payment, TutorBankAccount? account)
    {
        if (payment.StatusCode != "PENDING") return;
        if (account is null) throw new HireStoreException("tutor_bank_missing");
        payment.QrPayload = account.QrUrl(payment.AmountVnd, payment.TransferReference);
    }

    public async Task<HirePaymentDto> ConfirmCashAsync(Guid requestId, CancellationToken ct)
    {
        if (user.UserId is not { } actor) throw new HireStoreException("unauthorized");
        if (user.Role is not AccountRole.TUTOR) throw new HireStoreException("forbidden");

        HirePayment? result = null;
        HireRequest? updatedRequest = null;
        await store.ExecuteAsync(
            new(actor, Guid.Empty, Guid.Empty, RequestId: requestId, RequireOffering: false, RequireExpectedVersion: false),
            (session, _) =>
            {
                var request = session.Request ?? throw new HireStoreException("not_found");
                var now = clock.UtcNow;
                try
                {
                    var (payment, history) = request.ConfirmCashPayment(
                        actor, session.Offering.TutorUserId, now, session.Offering.CourseSessionCount);
                    session.AddPayment(payment);
                    session.AddStatusEvent(history);
                    session.NotifyOtherParticipant(
                        "HIRE_PAYMENT_COMPLETED",
                        "Gia sư đã xác nhận nhận học phí tiền mặt.",
                        now);
                    result = payment;
                    updatedRequest = request;
                }
                catch (HireRuleException e)
                {
                    throw new HireStoreException(e.Code);
                }
                return Task.CompletedTask;
            },
            ct);

        return Map(result!, updatedRequest?.Version);
    }

    internal static HirePaymentDto Map(HirePayment payment, Guid? requestVersion = null) => new()
    {
        Id = payment.Id,
        HireRequestId = payment.HireRequestId,
        UnitPriceVnd = payment.UnitPriceVnd,
        BillingSessions = payment.BillingSessions,
        AmountVnd = payment.AmountVnd,
        ProviderCode = payment.ProviderCode,
        TransferReference = payment.TransferReference,
        QrPayload = payment.QrPayload,
        Status = payment.StatusCode,
        PaidAt = payment.PaidAt,
        CreatedAt = payment.CreatedAt,
        RequestVersion = requestVersion,
    };
}
