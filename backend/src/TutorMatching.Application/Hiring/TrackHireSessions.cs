using System.Globalization;
using TutorMatching.Application.Abstractions;
using TutorMatching.Domain.Hiring;
using TutorMatching.Domain.Users;

namespace TutorMatching.Application.Hiring;

/// <summary>Lessons the tutor creates and ends, the learner's attendance, and the learner's receipt of a refund once the class is closed.</summary>
public sealed class TrackHireSessions(IHireRequestStore store, ICurrentUser user, IClock clock)
{
    public Task<HireResult> AddAsync(Guid id, AddHireSessionCommand command, CancellationToken ct) =>
        ExecuteAsync(id, AccountRole.TUTOR, (session, request, actor, now) =>
        {
            if (!TimeOnly.TryParseExact(command.StartTime, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var start))
                throw new HireRuleException("session_invalid");
            request.AddSession(actor, session.Offering.TutorUserId, command.Date, start, now);
            session.NotifyOtherParticipant("HIRE_SESSION_UPDATED",
                $"Gia sư đã tạo buổi học lúc {command.StartTime} ngày {command.Date.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)}.", now);
        }, ct);

    public Task<HireResult> RemoveAsync(Guid id, Guid sessionId, CancellationToken ct) =>
        ExecuteAsync(id, AccountRole.TUTOR, (session, request, actor, now) =>
        {
            request.RemoveSession(sessionId, actor, session.Offering.TutorUserId, now);
            session.NotifyOtherParticipant("HIRE_SESSION_UPDATED", "Gia sư đã xóa một buổi học chưa diễn ra.", now);
        }, ct);

    public Task<HireResult> MarkTaughtAsync(Guid id, Guid sessionId, CancellationToken ct) =>
        ExecuteAsync(id, AccountRole.TUTOR, (session, request, actor, now) =>
        {
            request.MarkTaught(sessionId, actor, session.Offering.TutorUserId, now);
            session.NotifyOtherParticipant("HIRE_SESSION_UPDATED",
                "Gia sư đã xác nhận kết thúc một buổi học. Vui lòng điểm danh trong 3 ngày.", now);
        }, ct);

    public Task<HireResult> ConfirmAsync(Guid id, Guid sessionId, bool attended, CancellationToken ct) =>
        ExecuteAsync(id, AccountRole.LEARNER, (session, request, actor, now) =>
        {
            request.ConfirmSession(sessionId, actor, attended, now);
            session.NotifyOtherParticipant("HIRE_SESSION_UPDATED", attended
                ? "Học viên đã điểm danh một buổi học." : "Học viên báo một buổi học chưa diễn ra.", now);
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
