using TutorMatching.Domain.Tutors;

namespace TutorMatching.Domain.Content;

/// <summary>A matched tutor offering to teach a learner's demand post; at most one per tutor and post.</summary>
public sealed class DemandApplication
{
    public const int MaxMessageLength = 1000;

    public Guid Id { get; set; }
    public Guid DemandPostId { get; set; }
    public Guid TutorProfileId { get; set; }
    public string? Message { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public DemandPost? DemandPost { get; set; }
    public TutorProfile? TutorProfile { get; set; }
}
