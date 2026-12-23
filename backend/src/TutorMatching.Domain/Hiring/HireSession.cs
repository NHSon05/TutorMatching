namespace TutorMatching.Domain.Hiring;

/// <summary>One lesson, created by the tutor. SCHEDULED → TAUGHT (tutor: it is over) → CONFIRMED (learner: I attended).</summary>
public sealed class HireSession
{
    /// <summary>A lesson the learner neither confirms nor disputes within this time counts as confirmed.</summary>
    public static readonly TimeSpan AutoConfirmAfter = TimeSpan.FromDays(3);

    public Guid Id { get; set; }
    public Guid HireRequestId { get; set; }
    public int Sequence { get; set; }
    public DateOnly Date { get; set; }
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public string StatusCode { get; set; } = "SCHEDULED";
    public DateTimeOffset? TaughtAt { get; set; }
    public DateTimeOffset? ConfirmedAt { get; set; }

    public HireRequest? HireRequest { get; set; }

    public static DateTime VietnamNow(DateTimeOffset now) =>
        TimeZoneInfo.ConvertTime(now, TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh")).DateTime;

    public bool HasStarted(DateTimeOffset now) => VietnamNow(now) >= Date.ToDateTime(StartTime);
    public bool HasEnded(DateTimeOffset now) => VietnamNow(now) >= Date.ToDateTime(EndTime);
    public bool IsSettled(DateTimeOffset now) =>
        StatusCode == "CONFIRMED" || (StatusCode == "TAUGHT" && now >= TaughtAt + AutoConfirmAfter);
    public bool AwaitsLearner(DateTimeOffset now) => StatusCode == "TAUGHT" && !IsSettled(now);
    /// <summary>The lesson is over and the tutor still has time to say it took place.</summary>
    public bool AwaitsTutor(DateTimeOffset now) =>
        StatusCode == "SCHEDULED" && HasEnded(now) && VietnamNow(now) < Date.ToDateTime(EndTime) + AutoConfirmAfter;
}
