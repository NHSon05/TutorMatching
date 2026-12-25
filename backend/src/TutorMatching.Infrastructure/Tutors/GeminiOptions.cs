namespace TutorMatching.Infrastructure.Tutors;

/// <summary>
/// Gemini configuration for reading tutor CVs, from env <c>GEMINI_API_KEY</c> and <c>GEMINI_MODEL</c>.
/// An empty key turns CV autofill off. Real CVs need a key on the paid tier: on the free tier Google
/// may use what is sent to improve its products.
/// </summary>
public sealed class GeminiOptions
{
    public string ApiKey { get; set; } = string.Empty;

    /// <summary>Measured in specs/012-cv-autofill/research.md, R9.</summary>
    public string Model { get; set; } = "gemini-3.5-flash-lite";
}
