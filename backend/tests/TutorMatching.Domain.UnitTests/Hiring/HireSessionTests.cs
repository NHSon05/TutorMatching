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

    /// <summary>Creates and completes the next lesson; returns the moment it was completed.</summary>
    private static DateTimeOffset Teach(HireRequest request)
    {
        request.AddSession(Tutor, Tutor, new DateOnly(2026, 11, 4).AddDays(request.Sessions.Count), new TimeOnly(18, 0), Now);
        var lesson = request.Sessions.Last();
        Settle(request, lesson);
        return Vietnam(lesson);
    }

    private static void Settle(HireRequest request, HireSession lesson)
    {
        request.ConfirmSession(lesson.Id, Learner, Vietnam(lesson));
        request.CompleteSession(lesson.Id, Tutor, Tutor, Vietnam(lesson));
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
        var at = Teach(request); // No payment is needed to teach.
        Assert.False(request.CanPay(Learner));
        Assert.Equal("bill_not_issued", Code(() => request.InitiatePayment(Learner, Guid.NewGuid(), Bank, at)));
        Assert.Equal("forbidden", Code(() => request.IssueBill(Learner, Tutor, Guid.NewGuid(), Bank, at)));
        Assert.Equal("payment_required", Code(() => request.Complete(Tutor, Tutor, true, null, at)));
        var one = Bill(at);
        Assert.Equal((1, 150_000, Learner), (one.BillingSessions, one.AmountVnd, one.PayerUserId));

        // Teaching goes on while a bill is open; the lesson goes on the next one.
        at = Teach(request);
        Pay(one, at);
        Assert.Equal(1, request.UnpaidLessons);

        // Unless the tutor bills again before being paid: the new bill adds up and replaces the old one.
        var ignored = Bill(at);

        Teach(request);
        at = Teach(request);
        var several = Bill(at);
        Assert.Equal((3, 450_000), (several.BillingSessions, several.AmountVnd));
        Assert.EndsWith(" L2", several.TransferReference);
        Assert.Equal("CANCELLED", ignored.StatusCode);
        Assert.Equal("state_conflict", Code(() => request.ReportTransfer(ignored, Learner, at)));
        request.ReportTransfer(several, Learner, at);
        Assert.Equal("payment_unresolved", Code(() => Bill(at)));
        request.ResolveTransfer(several, Tutor, Tutor, true, at);
        request.Complete(Learner, Tutor, true, null, at);
        Assert.Equal(("COMPLETED", "PAID", null), (request.StatusCode, request.PaymentStatusCode, request.RefundAmountVnd));
    }

    [Fact]
    public void TheLearnerConfirmsThenTheTutorCompletesAndOnlyThenItIsBilled()
    {
        var request = Accepted(course: false);
        request.AddSession(Tutor, Tutor, new DateOnly(2026, 11, 4), new TimeOnly(18, 0), Now);
        var lesson = request.Sessions.Single();
        var at = Vietnam(lesson);
        Assert.Equal("session_not_attended", Code(() => request.CompleteSession(lesson.Id, Tutor, Tutor, at)));
        Assert.Equal("forbidden", Code(() => request.ConfirmSession(lesson.Id, Tutor, at)));

        // The learner need not wait for the lesson to start.
        request.ConfirmSession(lesson.Id, Learner, Vietnam(lesson).AddDays(-1));
        Assert.Equal("ATTENDED", lesson.StatusCode);
        Assert.Equal("state_conflict", Code(() => request.ConfirmSession(lesson.Id, Learner, at)));
        Assert.Equal("state_conflict", Code(() => request.RemoveSession(lesson.Id, Tutor, Tutor, at)));
        Assert.Equal("nothing_to_bill", Code(() => request.ConfirmCashPayment(Tutor, Tutor, at)));
        Assert.Equal("sessions_incomplete", Code(() => request.Complete(Tutor, Tutor, true, null, at)));

        Assert.Equal("forbidden", Code(() => request.CompleteSession(lesson.Id, Learner, Tutor, at)));
        request.CompleteSession(lesson.Id, Tutor, Tutor, at);
        Assert.Equal(("CONFIRMED", 1), (lesson.StatusCode, request.UnpaidLessons));
        Assert.Equal(1, request.ConfirmCashPayment(Tutor, Tutor, at).Payment.BillingSessions);
    }

    [Fact]
    public void CancellingAPerLessonClassStillOwesTheLessonsAttended()
    {
        var request = Accepted(course: false, "BANK_TRANSFER");
        request.AddSession(Tutor, Tutor, new DateOnly(2026, 11, 4), new TimeOnly(18, 0), Now);
        var lesson = request.Sessions.Single();
        var at = Vietnam(lesson);
        Assert.Equal("session_unconfirmed", Code(() => request.Cancel(Learner, Tutor, true, "Đổi ý", at)));
        request.ConfirmSession(lesson.Id, Learner, at);
        request.Cancel(Learner, Tutor, true, "Đổi ý", at);

        // The tutor had not completed it yet; cancelling does not take that away.
        request.CompleteSession(lesson.Id, Tutor, Tutor, at);
        var bill = request.IssueBill(Tutor, Tutor, Guid.NewGuid(), Bank, at);
        request.ReportTransfer(bill, Learner, at);
        request.ResolveTransfer(bill, Tutor, Tutor, true, at);
        Assert.Equal(("CANCELLED", "PAID", 0), (request.StatusCode, request.PaymentStatusCode, request.UnpaidLessons));
        Assert.Equal("state_conflict", Code(() => request.AddSession(Tutor, Tutor, new DateOnly(2026, 12, 1), new TimeOnly(18, 0), Now)));
    }

    [Fact]
    public void CancellingAPaidCourseOwesTheLessonsNotTaught()
    {
        var request = PaidRequest();
        var first = request.Sessions.First();
        request.Payments.Single().StatusCode = "PENDING";
        Assert.Equal("state_conflict", Code(() => request.ConfirmSession(first.Id, Learner, Vietnam(first))));
        request.Payments.Single().StatusCode = "PAID";
        Settle(request, first);

        request.Cancel(Learner, Tutor, true, "Đổi lịch", Vietnam(first, 3));
        Assert.Equal(("CANCELLED", "REFUND_PENDING", 300_000), (request.StatusCode, request.PaymentStatusCode, request.RefundAmountVnd));
        Assert.Equal("forbidden", Code(() => request.ConfirmRefund(Tutor, Now)));
        request.ConfirmRefund(Learner, Now);
        Assert.Equal("REFUNDED", request.PaymentStatusCode);
        Assert.Equal("state_conflict", Code(() => request.ConfirmRefund(Learner, Now)));
    }

    [Fact]
    public void LearnerCannotCancelAwayALessonThatJustTookPlace()
    {
        var request = PaidRequest();
        var first = request.Sessions.First();
        Assert.Equal("session_unconfirmed", Code(() => request.Cancel(Learner, Tutor, true, "Đổi ý", Vietnam(first))));
        Assert.Equal(("ACCEPTED", "PAID", null), (request.StatusCode, request.PaymentStatusCode, request.RefundAmountVnd));

        // A lesson that never took place cannot hold the learner for longer than three days.
        request.Cancel(Learner, Tutor, true, "Đổi ý", Vietnam(first).AddDays(3));
        Assert.Equal(("CANCELLED", 450_000), (request.StatusCode, request.RefundAmountVnd));

        // The tutor may cancel at once: an unconfirmed lesson only costs them.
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
