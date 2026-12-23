namespace TutorMatching.Application.Tutors;

public enum ApplyToDemandOutcome { Applied, NotFound, AlreadyApplied }

public sealed record DemandApplicantDto(
    Guid TutorProfileId,
    string DisplayName,
    string? AvatarUrl,
    int? SessionRateVnd,
    decimal AverageRating,
    int ReviewCount,
    string? Message,
    DateTimeOffset AppliedAt);

public sealed record MyDemandPostDto(
    Guid DemandPostId,
    string RawContent,
    string? SubjectName,
    int? GradeLevel,
    DateTimeOffset CreatedAt,
    DateTimeOffset ExpiresAt,
    bool IsExpired,
    IReadOnlyList<DemandApplicantDto> Applicants);

public sealed record MyDemandPostPage(IReadOnlyList<MyDemandPostDto> Items);

public interface IDemandApplicationService
{
    /// <summary>Only an approved tutor the post was matched to may apply, once, while the post is open.</summary>
    Task<ApplyToDemandOutcome> ApplyAsync(Guid tutorUserId, Guid demandPostId, string? message, CancellationToken cancellationToken);
    Task<MyDemandPostPage> MineAsync(Guid learnerUserId, CancellationToken cancellationToken);
}
