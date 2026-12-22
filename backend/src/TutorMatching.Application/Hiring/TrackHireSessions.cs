using TutorMatching.Application.Abstractions;
using TutorMatching.Domain.Hiring;
using TutorMatching.Domain.Users;

namespace TutorMatching.Application.Hiring;

/// <summary>Attendance of dated lessons, and the learner's receipt of a refund after cancellation.</summary>
public sealed class TrackHireSessions(IHireRequestStore store, ICurrentUser user, IClock clock)
{
    public Task<HireResult> MarkTaughtAsync(Guid id, Guid sessionId, CancellationToken ct) =>
        ExecuteAsync(id, AccountRole.TUTOR, (session, request, actor, now) =>
        {
            request.MarkTaught(sessionId, actor, session.Offering.TutorUserId, now);
            session.NotifyOtherParticipant("HIRE_SESSION_UPDATED",
                "Gia sư đã điểm danh một buổi học. Vui lòng xác nhận trong 3 ngày.", now);
        }, ct);

    public Task<HireResult> ConfirmAsync(Guid id, Guid sessionId, bool attended, CancellationToken ct) =>
        ExecuteAsync(id, AccountRole.LEARNER, (session, request, actor, now) =>
        {
            request.ConfirmSession(sessionId, actor, attended, now);
            session.NotifyOtherParticipant("HIRE_SESSION_UPDATED", attended
                ? "Học viên đã xác nhận một buổi học." : "Học viên báo một buổi học chưa diễn ra.", now);
        }, ct);

    public Task<HireResult> ConfirmRefundAsync(Guid id, CancellationToken ct) =>
        ExecuteAsync(id, AccountRole.LEARNER, (session, request, actor, now) =>
        {
            session.AddStatusEvent(request.ConfirmRefund(actor, now));
            session.NotifyOtherParticipant("HIRE_PAYMENT_UPDATED", "Học viên đã xác nhận nhận tiền hoàn.", now);
        }, ct);

    private async Task<HireResult> ExecuteAsync(Guid id, AccountRole role,
        Action<IHireWriteSession, HireRequest, Guid, DateTimeOffset> action, CancellationToken ct)
    {
        if (user.UserId is not { } actor) throw new HireStoreException("unauthorized");
        if (user.Role != role) throw new HireStoreException("forbidden");
        HireRequest? request = null;
        await store.ExecuteAsync(new(actor, Guid.Empty, Guid.Empty, RequestId: id, RequireOffering: false,
            RequireExpectedVersion: false), (session, _) =>
        {
            request = session.Request ?? throw new HireStoreException("not_found");
            try { action(session, request, actor, clock.UtcNow); }
            catch (HireRuleException e) { throw new HireStoreException(e.Code); }
            return Task.CompletedTask;
        }, ct);
        return new HireResult { Id = request!.Id, Version = request.Version, Status = request.StatusCode };
    }
}
