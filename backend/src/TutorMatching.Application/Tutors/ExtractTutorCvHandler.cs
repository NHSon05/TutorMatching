using System.Globalization;
using TutorMatching.Application.Abstractions;
using TutorMatching.Application.Catalog;
using TutorMatching.Domain.Tutors;

namespace TutorMatching.Application.Tutors;

public sealed record CvSubjectSuggestion(Guid SubjectId, string Name);

/// <summary>Checked values the tutor may copy into the form. Contains personal data: never log it.</summary>
public sealed record CvSuggestions(
    string? FullName,
    DateOnly? DateOfBirth,
    string? PhoneNumber,
    IReadOnlyList<string> Languages,
    IReadOnlyList<CvSubjectSuggestion> Subjects,
    IReadOnlyList<string> LevelCodes,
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

/// <summary>Either suggestions or an error code, as listed in specs/012-cv-autofill/contracts/openapi.json.</summary>
public sealed record ExtractTutorCvResult(CvSuggestions? Suggestions, string? ErrorCode = null, TimeSpan? RetryAfter = null);

/// <summary>Reads a CV into suggestions. Saves nothing.</summary>
public sealed class ExtractTutorCvHandler(
    ITutorOnboardingService onboardingService,
    ICatalogService catalogService,
    ICvFileInspector fileInspector,
    IRedisDeduplicationService usageCounter,
    ICvExtractor extractor,
    IClock clock)
{
    public const int MaximumPerDay = 5;

    public async Task<ExtractTutorCvResult> HandleAsync(
        Guid userId,
        byte[] content,
        bool consent,
        CancellationToken cancellationToken = default)
    {
        if (!extractor.IsConfigured) return Fail("cv_service_unavailable");

        var profile = await onboardingService.GetOnboardingAsync(userId, cancellationToken);
        if (profile?.Status is not (TutorProfileStatus.DRAFT or TutorProfileStatus.REJECTED)) return Fail("profile_not_editable");
        if (!consent) return Fail("consent_required");

        var inspection = fileInspector.Inspect(content);
        if (inspection.File is not { } file)
        {
            return Fail(inspection.Error switch
            {
                CvFileError.Empty => "file_empty",
                CvFileError.TooLarge => "file_too_large",
                CvFileError.PasswordProtected => "file_password_protected",
                CvFileError.TooManyPages => "file_too_many_pages",
                CvFileError.UnsupportedType => "file_type_unsupported",
                _ => "file_unreadable"
            });
        }

        var subjects = await catalogService.ListAsync("subjects", false, null, cancellationToken);
        var levels = await catalogService.ListAsync("teaching-levels", false, null, cancellationToken);

        // Counted last, so a rejected file does not use up a try.
        var usage = await usageCounter.CheckDailyLimitAsync("cv-extract", userId.ToString("N"), MaximumPerDay, cancellationToken);
        if (!usage.IsAllowed) return new ExtractTutorCvResult(null, "daily_limit_reached", usage.RetryAfter);

        try
        {
            var extraction = await extractor.ExtractAsync(
                file,
                subjects.Select(subject => subject.Name).ToList(),
                levels.ToDictionary(level => level.Code, level => level.Name),
                cancellationToken);
            return new ExtractTutorCvResult(Check(extraction, subjects, levels));
        }
        catch (CvExtractionException exception)
        {
            return Fail(exception.Failure == CvExtractionFailure.Timeout ? "cv_service_timeout" : "cv_service_unavailable");
        }
    }

    // The AI's answer is untrusted input: whatever the profile could not store is left empty.
    private CvSuggestions Check(CvExtraction cv, IReadOnlyList<CatalogItem> subjects, IReadOnlyList<CatalogItem> levels)
    {
        var today = DateOnly.FromDateTime(clock.UtcNow.UtcDateTime);
        var educationType = Text(cv.EducationType, 32)?.ToUpperInvariant();
        if (educationType is not ("GRADUATED" or "STUDYING" or "NO_DEGREE")) educationType = null;

        return new CvSuggestions(
            Text(cv.FullName, 100) is { Length: >= 2 } name ? name : null,
            DateOnly.TryParseExact(cv.DateOfBirth, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var born)
                && born.Year >= 1900 && born < today ? born : null,
            Phone(cv.PhoneNumber),
            cv.Languages.Select(language => Text(language, 50)).OfType<string>()
                .Distinct(StringComparer.OrdinalIgnoreCase).Take(10).ToList(),
            subjects.Where(subject => Contains(cv.Subjects, subject.Name))
                .Select(subject => new CvSubjectSuggestion(Guid.Parse(subject.Code), subject.Name)).ToList(),
            levels.Where(level => Contains(cv.TeachingLevels, level.Code)).Select(level => level.Code).ToList(),
            educationType,
            Text(cv.SchoolName, 256),
            Text(cv.Degree, 256),
            Text(cv.Specialization, 256),
            Between(cv.YearOfStudy, 1, 10),
            Between(cv.ExperienceYears, 0, 60),
            cv.Certifications.Where(certificate => Text(certificate?.Name, 256) is not null).Take(20)
                .Select(certificate => new CvCertification(
                    Text(certificate.Name, 256)!, Text(certificate.Issuer, 256), Between(certificate.IssueYear, 1950, today.Year)))
                .ToList(),
            Text(cv.Bio, 4000),
            Text(cv.TeachingMethodology, 4000),
            Text(cv.AchievementsAndResults, 4000));
    }

    private static string? Text(string? value, int maximumLength)
    {
        var text = value?.Trim();
        return text is { Length: > 0 } && text.Length <= maximumLength && !text.Contains('\0') ? text : null;
    }

    private static string? Phone(string? value)
    {
        if (value is null) return null;
        var digits = string.Concat(value.Where(char.IsAsciiDigit));
        return digits.Length is >= 8 and <= 15 ? (value.TrimStart().StartsWith('+') ? "+" : "") + digits : null;
    }

    private static int? Between(int? value, int minimum, int maximum) => value >= minimum && value <= maximum ? value : null;

    private static bool Contains(IReadOnlyList<string> values, string wanted) =>
        values.Any(value => string.Equals(value?.Trim(), wanted, StringComparison.OrdinalIgnoreCase));

    private static ExtractTutorCvResult Fail(string code) => new(null, code);
}
