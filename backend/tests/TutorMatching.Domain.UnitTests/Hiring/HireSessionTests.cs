using TutorMatching.Domain.Hiring;
using TutorMatching.Domain.Tutors;

namespace TutorMatching.Domain.UnitTests.Hiring;

public sealed class HireSessionTests
{
    private static readonly Guid Learner = Guid.NewGuid(), Tutor = Guid.NewGuid();
    private static readonly DateTimeOffset Now = new(2026, 10, 30, 8, 0, 0, TimeSpan.Zero);

    private static HireTerms Terms(int perWeek, int minutes, params WeeklyWindow[] windows) =>
        // 2026-11-04 is a Wednesday.
        new(new DateOnly(2026, 11, 4), perWeek, minutes, "ONLINE", null, null, null, 150_000, [.. windows]);
    private static WeeklyWindow Window(int day, int from, int to) => new(day, new TimeOnly(from, 0), new TimeOnly(to, 0));
    private static DateTimeOffset Vietnam(HireSession s, int minutes = 0) =>
        new DateTimeOffset(s.Date.ToDateTime(s.EndTime), TimeSpan.FromHours(7)).AddMinutes(minutes);

    private static HireRequest PaidRequest()
    {
        var request = new HireRequest { Id = Guid.NewGuid(), RequesterUserId = Learner, PaymentMethodCode = "CASH",
            InitialTerms = Terms(2, 60, Window(1, 18, 19), Window(3, 18, 19)) };
        request.AcceptInitial(Tutor, Tutor, Now, null, null, courseSessionCount: 3);
        request.ConfirmCashPayment(Tutor, Tutor, Now);
        return request;
    }

    [Fact]
    public void PlanDatesTheWholePackageFromTheStartDateOnAgreedSlots()
    {
        var sessions = HireSession.Plan(Guid.NewGuid(), Terms(2, 60, Window(1, 18, 19), Window(3, 18, 19)), 3);
        Assert.Equal([new(2026, 11, 4), new(2026, 11, 9), new(2026, 11, 11)], sessions.Select(s => s.Date));
        Assert.Equal([1, 2, 3], sessions.Select(s => s.Sequence));
        Assert.All(sessions, s => Assert.Equal((new TimeOnly(18, 0), new TimeOnly(19, 0)), (s.StartTime, s.EndTime)));
    }

    [Fact]
    public void PlanSpreadsOverDaysAndSplitsTouchingHalfHourWindows()
    {
        // Monday 18:00–20:00 given as touching pieces fits two lessons, but Sunday is used first.
        var terms = Terms(2, 60, Window(1, 18, 19), Window(1, 19, 20), Window(7, 8, 9));
        Assert.Equal([new(2026, 11, 8), new(2026, 11, 9)], HireSession.Plan(Guid.NewGuid(), terms, 2).Select(s => s.Date));
        var three = HireSession.Plan(Guid.NewGuid(), terms with { SessionsPerWeek = 3 }, 3);
        Assert.Equal([new TimeOnly(8, 0), new TimeOnly(18, 0), new TimeOnly(19, 0)], three.Select(s => s.StartTime));
    }

    [Fact]
    public void TutorMarksOnlyAfterTheLessonAndLearnerConfirmsOrDisputes()
    {
        var request = PaidRequest();
        var first = request.Sessions.First();
        Assert.Equal("session_not_ended", Code(() => request.MarkTaught(first.Id, Tutor, Tutor, Vietnam(first, -1))));
        Assert.Equal("forbidden", Code(() => request.MarkTaught(first.Id, Learner, Tutor, Vietnam(first))));

        request.MarkTaught(first.Id, Tutor, Tutor, Vietnam(first));
        Assert.Equal("forbidden", Code(() => request.ConfirmSession(first.Id, Tutor, true, Vietnam(first))));
        request.ConfirmSession(first.Id, Learner, attended: false, Vietnam(first, 5));
        Assert.Equal(("SCHEDULED", null), (first.StatusCode, first.TaughtAt));

        request.MarkTaught(first.Id, Tutor, Tutor, Vietnam(first, 10));
        request.ConfirmSession(first.Id, Learner, attended: true, Vietnam(first, 15));
        Assert.Equal("CONFIRMED", first.StatusCode);
    }

    [Fact]
    public void UnpaidLessonsCannotBeMarkedAndSilenceConfirmsAfterThreeDays()
    {
        var request = PaidRequest();
        var last = request.Sessions.Last();
        request.PaymentStatusCode = "UNPAID";
        Assert.Equal("payment_required", Code(() => request.MarkTaught(last.Id, Tutor, Tutor, Vietnam(last))));
        request.PaymentStatusCode = "PAID";

        foreach (var session in request.Sessions) request.MarkTaught(session.Id, Tutor, Tutor, Vietnam(last));
        Assert.True(request.HasUnfinishedSessions(Vietnam(last).AddDays(3).AddMinutes(-1)));
        var settled = Vietnam(last).AddDays(3);
        Assert.False(request.HasUnfinishedSessions(settled));
        Assert.Equal("state_conflict", Code(() => request.ConfirmSession(last.Id, Learner, false, settled)));
        request.Complete(Tutor, Tutor, true, null, settled);
        Assert.Equal("COMPLETED", request.StatusCode);
    }

    [Fact]
    public void CancellingAPaidPackageOwesTheLessonsNotTaught()
    {
        var request = PaidRequest();
        var first = request.Sessions.First();
        request.MarkTaught(first.Id, Tutor, Tutor, Vietnam(first));
        Assert.Equal("session_unconfirmed", Code(() => request.Cancel(Tutor, Tutor, true, "Bận", Vietnam(first, 1))));
        Assert.Equal("ACCEPTED", request.StatusCode);
        request.ConfirmSession(first.Id, Learner, true, Vietnam(first, 2));

        request.Cancel(Learner, Tutor, true, "Đổi lịch", Vietnam(first, 3));
        Assert.Equal(("CANCELLED", "REFUND_PENDING", 300_000), (request.StatusCode, request.PaymentStatusCode, request.RefundAmountVnd));
        Assert.Equal("forbidden", Code(() => request.ConfirmRefund(Tutor, Now)));
        request.ConfirmRefund(Learner, Now);
        Assert.Equal("REFUNDED", request.PaymentStatusCode);
        Assert.Equal("state_conflict", Code(() => request.ConfirmRefund(Learner, Now)));
    }

    [Fact]
    public void CancellingWaitsForAnUnresolvedTransferAndOwesNothingWhenUnpaid()
    {
        var request = PaidRequest();
        request.PaymentStatusCode = "AWAITING_CONFIRMATION";
        Assert.Equal("payment_unresolved", Code(() => request.Cancel(Learner, Tutor, true, "Đổi ý", Now)));
        request.PaymentStatusCode = "UNPAID";
        request.Cancel(Learner, Tutor, true, "Đổi ý", Now);
        Assert.Equal(("UNPAID", null), (request.PaymentStatusCode, request.RefundAmountVnd));
    }

    private static string Code(Action action) => Assert.Throws<HireRuleException>(action).Code;
}
