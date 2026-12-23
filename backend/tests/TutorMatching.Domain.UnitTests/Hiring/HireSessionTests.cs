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

    private static readonly TutorBankAccount Bank = new("VCB", "0123456789", "SYNTHETIC");

    private static HireRequest Accepted(bool course, string method = "CASH")
    {
        var request = new HireRequest { Id = Guid.NewGuid(), RequesterUserId = Learner, PaymentMethodCode = method,
            CourseId = course ? Guid.NewGuid() : null, InitialTerms = Terms(2, 60, Window(1, 18, 19), Window(3, 18, 19)) };
        request.AcceptInitial(Tutor, Tutor, Now, null, null);
        return request;
    }

    /// <summary>Teaches and attends the next lesson; returns the moment it was settled.</summary>
    private static DateTimeOffset Attend(HireRequest request)
    {
        request.AddSession(Tutor, Tutor, new DateOnly(2026, 11, 4).AddDays(request.Sessions.Count), new TimeOnly(18, 0), Now);
        var lesson = request.Sessions.Last();
        request.MarkTaught(lesson.Id, Tutor, Tutor, Vietnam(lesson));
        request.ConfirmSession(lesson.Id, Learner, true, Vietnam(lesson));
        return Vietnam(lesson);
    }

    private static HireRequest PaidRequest()
    {
        var request = Accepted(course: true);
        request.ConfirmCashPayment(Tutor, Tutor, Now, 3);
        foreach (var day in new[] { 4, 9, 11 })
            request.AddSession(Tutor, Tutor, new DateOnly(2026, 11, day), new TimeOnly(18, 0), Now);
        return request;
    }

    [Fact]
    public void AcceptingPlansNothingAndTheTutorCreatesLessonsOnlyWithinThePaidCourse()
    {
        var request = Accepted(course: true);
        Assert.Empty(request.Sessions);
        var date = new DateOnly(2026, 11, 4);
        void Add(DateOnly on, int hour, int minute = 0) => request.AddSession(Tutor, Tutor, on, new TimeOnly(hour, minute), Now);

        Assert.Equal("payment_required", Code(() => Add(date, 18)));
        request.ConfirmCashPayment(Tutor, Tutor, Now, 2);
        Assert.Equal("already_paid", Code(() => request.ConfirmCashPayment(Tutor, Tutor, Now, 2)));
        Assert.Equal("forbidden", Code(() => request.AddSession(Learner, Tutor, date, new TimeOnly(18, 0), Now)));
        // Accepted on 30 October; lessons may start before the agreed 4 November, not before the class existed.
        var acceptedOn = new DateOnly(2026, 10, 30);
        Assert.Equal("session_invalid", Code(() => Add(acceptedOn.AddDays(-1), 18)));
        Add(acceptedOn, 18);
        request.RemoveSession(request.Sessions.Single().Id, Tutor, Tutor, Now);
        Assert.Equal("session_invalid", Code(() => Add(date, 23, 30)));

        Add(date, 18);
        Assert.Equal(new TimeOnly(19, 0), request.Sessions.Single().EndTime);
        Assert.Equal("session_overlap", Code(() => Add(date, 18, 30)));
        Add(date, 19); // Touching lessons are fine, and the agreed weekly slots are only a guide.
        Assert.Equal("sessions_exhausted", Code(() => Add(date.AddDays(1), 18)));

        // Removing a lesson gives its slot back.
        Assert.Equal("forbidden", Code(() => request.RemoveSession(request.Sessions.First().Id, Learner, Tutor, Now)));
        request.RemoveSession(request.Sessions.First().Id, Tutor, Tutor, Now);
        Add(date.AddDays(1), 18);
        Assert.Equal([2, 3], request.Sessions.Select(x => x.Sequence));
    }

    [Fact]
    public void TheTutorBillsOneLessonOrLetsSeveralAddUp()
    {
        var request = Accepted(course: false, "BANK_TRANSFER");
        HirePayment Bill(DateTimeOffset at) => request.IssueBill(Tutor, Tutor, Guid.NewGuid(), Bank, at);
        void Pay(HirePayment bill, DateTimeOffset at)
        {
            Assert.True(request.CanPay(Learner));
            request.ReportTransfer(bill, Learner, at);
            request.ResolveTransfer(bill, Tutor, Tutor, true, at);
        }

        Assert.Equal("nothing_to_bill", Code(() => Bill(Now)));
        var at = Attend(request); // No payment is needed to teach.
        Assert.False(request.CanPay(Learner));
        Assert.Equal("bill_not_issued", Code(() => request.InitiatePayment(Learner, Guid.NewGuid(), Bank, at)));
        Assert.Equal("forbidden", Code(() => request.IssueBill(Learner, Tutor, Guid.NewGuid(), Bank, at)));
        Assert.Equal("payment_required", Code(() => request.Complete(Tutor, Tutor, true, null, at)));
        var one = Bill(at);
        Assert.Equal((1, 150_000, Learner), (one.BillingSessions, one.AmountVnd, one.PayerUserId));

        // A lesson attended while a bill is open goes on the next one.
        at = Attend(request);
        Assert.Equal("payment_unresolved", Code(() => Bill(at)));
        Pay(one, at);
        Assert.Equal(1, request.UnpaidLessons(at));

        Attend(request);
        at = Attend(request);
        var several = Bill(at);
        Assert.Equal((3, 450_000), (several.BillingSessions, several.AmountVnd));
        Assert.EndsWith(" L2", several.TransferReference);
        Pay(several, at);
        request.Complete(Learner, Tutor, true, null, at);
        Assert.Equal(("COMPLETED", "PAID", null), (request.StatusCode, request.PaymentStatusCode, request.RefundAmountVnd));
    }

    [Fact]
    public void ALessonIsBilledOnlyOnceAttendedOrLeftUnanswered()
    {
        var request = Accepted(course: false);
        request.AddSession(Tutor, Tutor, new DateOnly(2026, 11, 4), new TimeOnly(18, 0), Now);
        var lesson = request.Sessions.Single();
        request.MarkTaught(lesson.Id, Tutor, Tutor, Vietnam(lesson));
        Assert.Equal("nothing_to_bill", Code(() => request.ConfirmCashPayment(Tutor, Tutor, Vietnam(lesson))));
        Assert.Equal(1, request.ConfirmCashPayment(Tutor, Tutor, Vietnam(lesson).AddDays(3)).Payment.BillingSessions);
    }

    [Fact]
    public void CancellingAPerLessonClassStillOwesTheLessonsAttended()
    {
        var request = Accepted(course: false, "BANK_TRANSFER");
        request.AddSession(Tutor, Tutor, new DateOnly(2026, 11, 3).AddDays(1), new TimeOnly(18, 0), Now);
        var lesson = request.Sessions.Single();
        Assert.Equal("session_unmarked", Code(() => request.Cancel(Learner, Tutor, true, "Đổi ý", Vietnam(lesson))));
        request.MarkTaught(lesson.Id, Tutor, Tutor, Vietnam(lesson));
        Assert.Equal("session_unconfirmed", Code(() => request.Cancel(Learner, Tutor, true, "Đổi ý", Vietnam(lesson))));
        request.ConfirmSession(lesson.Id, Learner, true, Vietnam(lesson));

        request.Cancel(Learner, Tutor, true, "Đổi ý", Vietnam(lesson));
        var bill = request.IssueBill(Tutor, Tutor, Guid.NewGuid(), Bank, Vietnam(lesson));
        request.ReportTransfer(bill, Learner, Vietnam(lesson));
        request.ResolveTransfer(bill, Tutor, Tutor, true, Vietnam(lesson));
        Assert.Equal(("CANCELLED", "PAID", 0), (request.StatusCode, request.PaymentStatusCode, request.UnpaidLessons(Vietnam(lesson))));
        Assert.Equal("state_conflict", Code(() => request.AddSession(Tutor, Tutor, new DateOnly(2026, 12, 1), new TimeOnly(18, 0), Now)));
    }

    [Fact]
    public void TutorEndsALessonOnceItStartedAndLearnerConfirmsOrDisputes()
    {
        var request = PaidRequest();
        var first = request.Sessions.First();
        Assert.Equal("session_not_started", Code(() => request.MarkTaught(first.Id, Tutor, Tutor, Vietnam(first, -61))));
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
        request.Payments.Single().StatusCode = "PENDING";
        Assert.Equal("payment_required", Code(() => request.MarkTaught(last.Id, Tutor, Tutor, Vietnam(last))));
        request.Payments.Single().StatusCode = "PAID";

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
    public void LearnerCannotCancelAwayALessonTheTutorCanStillMark()
    {
        var request = PaidRequest();
        var first = request.Sessions.First();
        Assert.Equal("session_unmarked", Code(() => request.Cancel(Learner, Tutor, true, "Đổi ý", Vietnam(first))));
        Assert.Equal(("ACCEPTED", "PAID", null), (request.StatusCode, request.PaymentStatusCode, request.RefundAmountVnd));

        // An absent tutor cannot hold the learner for longer than three days.
        request.Cancel(Learner, Tutor, true, "Đổi ý", Vietnam(first).AddDays(3));
        Assert.Equal(("CANCELLED", 450_000), (request.StatusCode, request.RefundAmountVnd));

        // The tutor may cancel at once: an unmarked lesson only costs them.
        var other = PaidRequest();
        other.Cancel(Tutor, Tutor, true, "Bận", Vietnam(other.Sessions.First()));
        Assert.Equal(450_000, other.RefundAmountVnd);
    }

    [Fact]
    public void CancellingWaitsForAnUnresolvedTransferAndOwesNothingWhenUnpaid()
    {
        var request = PaidRequest();
        request.PaymentStatusCode = "AWAITING_CONFIRMATION";
        Assert.Equal("payment_unresolved", Code(() => request.Cancel(Learner, Tutor, true, "Đổi ý", Now)));
        request.PaymentStatusCode = "UNPAID";
        request.Payments.Clear();
        request.Cancel(Learner, Tutor, true, "Đổi ý", Now);
        Assert.Equal(("UNPAID", null), (request.PaymentStatusCode, request.RefundAmountVnd));
    }

    private static string Code(Action action) => Assert.Throws<HireRuleException>(action).Code;
}
