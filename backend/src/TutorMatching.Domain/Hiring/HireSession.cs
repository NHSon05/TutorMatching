using TutorMatching.Domain.Tutors;

namespace TutorMatching.Domain.Hiring;

/// <summary>One dated lesson of an accepted package. SCHEDULED → TAUGHT (tutor) → CONFIRMED (learner).</summary>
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

    public bool HasEnded(DateTimeOffset now) => VietnamNow(now) >= Date.ToDateTime(EndTime);
    public bool IsSettled(DateTimeOffset now) =>
        StatusCode == "CONFIRMED" || (StatusCode == "TAUGHT" && now >= TaughtAt + AutoConfirmAfter);
    public bool AwaitsLearner(DateTimeOffset now) => StatusCode == "TAUGHT" && !IsSettled(now);

    /// <summary>Dates the package from the agreed weekly windows, spreading lessons over different days first.</summary>
    public static IReadOnlyList<HireSession> Plan(Guid requestId, HireTerms terms, int count)
    {
        var blocks = new List<(WeeklyWindow Slot, int Order)>();
        foreach (var day in WeeklyAvailability.Merge(terms.Schedules).GroupBy(w => w.DayOfWeek))
        {
            var order = 0;
            foreach (var window in day)
                for (var minutes = terms.DurationMinutes; minutes <= (window.EndTime - window.StartTime).TotalMinutes; minutes += terms.DurationMinutes)
                    blocks.Add((new WeeklyWindow(day.Key, window.StartTime.AddMinutes(minutes - terms.DurationMinutes),
                        window.StartTime.AddMinutes(minutes)), order++));
        }
        var weekly = blocks.OrderBy(b => b.Order).ThenBy(b => b.Slot.DayOfWeek).Take(terms.SessionsPerWeek)
            .Select(b => b.Slot).OrderBy(s => s.StartTime).ToLookup(s => s.DayOfWeek);

        var sessions = new List<HireSession>(count);
        for (var date = terms.StartDate; weekly.Count > 0 && sessions.Count < count; date = date.AddDays(1))
            // Monday = 1 … Sunday = 7, as in the weekly availability.
            foreach (var slot in weekly[date.DayOfWeek == DayOfWeek.Sunday ? 7 : (int)date.DayOfWeek].Take(count - sessions.Count))
                sessions.Add(new HireSession
                {
                    Id = Guid.NewGuid(), HireRequestId = requestId, Sequence = sessions.Count + 1,
                    Date = date, StartTime = slot.StartTime, EndTime = slot.EndTime,
                });
        return sessions;
    }
}
