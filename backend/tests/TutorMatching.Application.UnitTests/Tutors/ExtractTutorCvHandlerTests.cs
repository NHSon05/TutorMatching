using TutorMatching.Application.Abstractions;
using TutorMatching.Application.Catalog;
using TutorMatching.Application.Tutors;
using TutorMatching.Domain.Tutors;
using TutorMatching.Infrastructure.Storage;
using TutorMatching.Infrastructure.Tutors;

namespace TutorMatching.Application.UnitTests.Tutors;

/// <summary>What the AI says is untrusted: values the profile could not hold must come out empty.</summary>
public sealed class ExtractTutorCvHandlerTests
{
    private static readonly Guid MathId = Guid.NewGuid();
    private static readonly CvExtraction Empty = new(null, null, null, [], [], [], null, null, null, null, null, null, [], null, null, null);

    [Fact]
    public async Task ImpossibleValues_AreLeftEmpty()
    {
        var result = await RunAsync(Empty with
        {
            FullName = new string('a', 101),
            DateOfBirth = "2030-01-01",
            PhoneNumber = "12",
            Languages = [" Tiếng Anh ", "tiếng anh", "", new string('b', 51)],
            Subjects = ["Cờ vua"],
            TeachingLevels = ["KINDERGARTEN"],
            EducationType = "DOCTOR",
            SchoolName = new string('c', 257),
            YearOfStudy = 50,
            ExperienceYears = -1,
            Certifications = [new(" ", null, null), new("IELTS", " ", 2999)],
            Bio = new string('d', 4001),
            TeachingMethodology = "   "
        });

        Assert.Equivalent(new CvSuggestions(null, null, null, ["Tiếng Anh"], [], [], null, null, null, null, null, null,
            [new CvCertification("IELTS", null, null)], null, null, null), result, strict: true);
    }

    [Theory]
    [InlineData("12/03/2003")]
    [InlineData("2003-02-30")]
    [InlineData("1890-01-01")]
    public async Task WrongDates_AreLeftEmpty(string date) => Assert.Null((await RunAsync(Empty with { DateOfBirth = date })).DateOfBirth);

    [Fact]
    public async Task ValidValues_AreTidied()
    {
        var result = await RunAsync(Empty with
        {
            FullName = " Nguyễn Văn Mẫu ", DateOfBirth = "2003-03-12", PhoneNumber = "+84 100 000 101",
            Subjects = ["toán học", "Toán học"], TeachingLevels = ["primary"], EducationType = "studying", ExperienceYears = 0
        });

        Assert.Equal("Nguyễn Văn Mẫu", result.FullName);
        Assert.Equal(new DateOnly(2003, 3, 12), result.DateOfBirth);
        Assert.Equal("+84100000101", result.PhoneNumber);
        Assert.Equal(new CvSubjectSuggestion(MathId, "Toán học"), Assert.Single(result.Subjects));
        Assert.Equal("PRIMARY", Assert.Single(result.LevelCodes));
        Assert.Equal("STUDYING", result.EducationType);
        Assert.Equal(0, result.ExperienceYears);
    }

    private static async Task<CvSuggestions> RunAsync(CvExtraction answer)
    {
        var stubs = new Stubs(answer);
        var handler = new ExtractTutorCvHandler(stubs, stubs, new CvFileInspector(), new RedisDeduplicationService(), stubs, stubs);
        var result = await handler.HandleAsync(Guid.NewGuid(), [0xFF, 0xD8, 0xFF, 0xE0], consent: true);
        Assert.Null(result.ErrorCode);
        return result.Suggestions!;
    }

    private sealed class Stubs(CvExtraction answer) : ITutorOnboardingService, ICatalogService, ICvExtractor, IClock
    {
        public DateTimeOffset UtcNow => new(2026, 12, 24, 0, 0, 0, TimeSpan.Zero);
        public bool IsConfigured => true;

        public Task<CvExtraction> ExtractAsync(CvFile file, IReadOnlyList<string> subjectNames, IReadOnlyDictionary<string, string> levelNamesByCode, CancellationToken cancellationToken = default) =>
            Task.FromResult(answer);

        public Task<IReadOnlyList<CatalogItem>> ListAsync(string kind, bool includeInactive, string? provinceCode, CancellationToken token) =>
            Task.FromResult<IReadOnlyList<CatalogItem>>(kind == "subjects"
                ? [new(MathId.ToString(), "Toán học", true)]
                : [new("PRIMARY", "Tiểu học", true)]);

        public Task<TutorOnboardingData?> GetOnboardingAsync(Guid userId, CancellationToken cancellationToken = default) =>
            Task.FromResult<TutorOnboardingData?>(new(TutorProfileStatus.DRAFT, 1, new(null, null, null, null, null, null), null, false, [],
                new(null, null, null, null, null), new(null, null, null, null), new(null, null, null, true), null, null, Guid.Empty));

        public Task<CatalogResult> SaveAsync(string kind, CatalogItem item, bool create, Guid actor, CancellationToken token) => throw new NotSupportedException();
        public Task<SaveDraftResult> SaveDraftAsync(Guid userId, SaveDraftCommand command, CancellationToken cancellationToken = default) => throw new NotSupportedException();
        public Task<SubmitResult> SubmitAsync(Guid userId, CancellationToken cancellationToken = default, Guid? expectedVersion = null) => throw new NotSupportedException();
        public Task<string> UpdateAvatarAsync(Guid userId, string avatarUrl, CancellationToken cancellationToken = default) => throw new NotSupportedException();
    }
}
