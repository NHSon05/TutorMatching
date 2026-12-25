namespace TutorMatching.Application.Tutors;

public enum CvFileError
{
    Empty,
    TooLarge,
    UnsupportedType,
    PasswordProtected,
    TooManyPages,
    Unreadable
}

/// <summary>Exactly one of the two values is set.</summary>
public sealed record CvFileInspection(CvFile? File, CvFileError? Error);

/// <summary>Decides from the bytes, not from the file name or the declared content type.</summary>
public interface ICvFileInspector
{
    public const int MaximumBytes = 10 * 1024 * 1024;
    public const int MaximumPdfPages = 5;

    CvFileInspection Inspect(byte[] content);
}
