namespace TutorMatching.Domain.Hiring;

/// <summary>One lesson, created by the tutor. SCHEDULED → ATTENDED (learner: I had it) → CONFIRMED (tutor: it is complete).
/// Only a CONFIRMED lesson can be billed.</summary>
public sealed class HireSession
{
    /// <summary>How long after a lesson the learner cannot leave without confirming it.</summary>
    public static readonly TimeSpan ConfirmationWindow = TimeSpan.FromDays(3);

    public Guid Id { get; set; }
    public Guid HireRequestId { get; set; }
    public int Sequence { get; set; }
    public DateOnly Date { get; set; }
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public string StatusCode { get; set; } = "SCHEDULED";
    public DateTimeOffset? AttendedAt { get; set; }
    public DateTimeOffset? ConfirmedAt { get; set; }

    public HireRequest? HireRequest { get; set; }

    public static DateTime VietnamNow(DateTimeOffset now) =>
        TimeZoneInfo.ConvertTime(now, TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh")).DateTime;

    public bool HasEnded(DateTimeOffset now) => VietnamNow(now) >= Date.ToDateTime(EndTime);
    /// <summary>The lesson is over but the learner has not said whether they had it.</summary>
    public bool AwaitsLearner(DateTimeOffset now) =>
        StatusCode == "SCHEDULED" && HasEnded(now) && VietnamNow(now) < Date.ToDateTime(EndTime) + ConfirmationWindow;
}
