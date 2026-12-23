namespace TutorMatching.Application.Tutors;

public sealed record TutorBankAccountDto(string BankCode, string AccountNumber, string AccountName);

public sealed record TutorOverviewDto(
    int ActiveLearners,
    int PendingRequests,
    int NewOpportunities,
    int PaymentsToConfirm,
    int SessionsToComplete,
    bool HasBankAccount,
    IReadOnlyList<TodaySessionDto> TodaySessions);

public sealed record TodaySessionDto(
    Guid SessionId,
    Guid HireRequestId,
    string LearnerName,
    string SubjectName,
    string TeachingMode,
    string StartTime,
    string EndTime,
    string Status);

/// <summary>Numbers a tutor needs at a glance, and the account learners pay into.</summary>
public interface ITutorWorkspaceService
{
    Task<TutorOverviewDto> OverviewAsync(Guid userId, CancellationToken cancellationToken);
    Task<TutorBankAccountDto?> BankAccountAsync(Guid userId, CancellationToken cancellationToken);
    /// <returns>False when the user has no tutor profile yet.</returns>
    Task<bool> SaveBankAccountAsync(Guid userId, TutorBankAccountDto account, CancellationToken cancellationToken);
}
