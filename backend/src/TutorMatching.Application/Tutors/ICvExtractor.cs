namespace TutorMatching.Application.Tutors;

/// <summary>A CV that passed <see cref="ICvFileInspector"/>. Held in memory only; never store or log it.</summary>
public sealed record CvFile(byte[] Content, string MediaType);

/// <summary>What the CV states, before any check against the catalog. Contains personal data: never log it.</summary>
public sealed record CvExtraction(
    string? FullName,
    string? DateOfBirth,
    string? PhoneNumber,
    IReadOnlyList<string> Languages,
    IReadOnlyList<string> Subjects,
    IReadOnlyList<string> TeachingLevels,
    string? EducationType,
    string? SchoolName,
    string? Degree,
    string? Specialization,
    int? YearOfStudy,
    int? ExperienceYears,
    IReadOnlyList<CvCertification> Certifications,
    string? Bio,
    string? TeachingMethodology,
    string? AchievementsAndResults);

public sealed record CvCertification(string Name, string? Issuer, int? IssueYear);

public enum CvExtractionFailure
{
    /// <summary>The service refused, was overloaded, or could not be reached.</summary>
    Unavailable,
    Timeout,
    /// <summary>The service answered, but not with usable data.</summary>
    InvalidResponse
}

/// <summary>The message must never carry CV content or the service's raw answer.</summary>
public sealed class CvExtractionException(CvExtractionFailure failure, Exception? innerException = null)
    : Exception($"CV extraction failed: {failure}.", innerException)
{
    public CvExtractionFailure Failure { get; } = failure;
}

/// <summary>Reads a CV with an external AI service.</summary>
public interface ICvExtractor
{
    /// <summary>False when no API key is configured; the feature is then hidden.</summary>
    bool IsConfigured { get; }

    /// <param name="subjectNames">Active catalog subjects; the service may only answer with these.</param>
    /// <param name="levelNamesByCode">Active teaching levels, for example PRIMARY → Tiểu học.</param>
    /// <exception cref="CvExtractionException">The CV could not be read.</exception>
    Task<CvExtraction> ExtractAsync(
        CvFile file,
        IReadOnlyList<string> subjectNames,
        IReadOnlyDictionary<string, string> levelNamesByCode,
        CancellationToken cancellationToken = default);
}
