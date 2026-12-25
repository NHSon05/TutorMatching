using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using TutorMatching.Api.IntegrationTests.Authentication;
using TutorMatching.Api.IntegrationTests.Fixtures;
using TutorMatching.Application.Tutors;
using TutorMatching.Domain.Catalog;
using TutorMatching.Domain.Tutors;
using TutorMatching.Domain.Users;
using TutorMatching.Infrastructure.Persistence;

namespace TutorMatching.Api.IntegrationTests.Tutors;

[Collection("Redis API")]
public sealed class CvExtractEndpointTests(PostgreSqlFixture postgres, RedisTestFixture redis)
{
    private const string Url = "/api/v1/tutor/onboarding/cv-extract";
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3];
    private static readonly CvExtraction Cv = new(
        "Người Trong Cv", "2003-03-12", "0100 000 101", ["Tiếng Việt"], ["Môn thử CV", "Môn đã ẩn"], ["cv_level"],
        "STUDYING", "Trường Bí Mật", "Cử nhân", "Toán", 4, 3, [new("IELTS 7.0", "IDP", 2024)], "Lời giới thiệu riêng", null, null);

    [Fact]
    public async Task Tutor_GetsSuggestions_AndNothingIsSavedOrLogged()
    {
        await using var factory = await CreateFactoryAsync();
        using var client = factory.CreateApiClient();
        await OnboardingContractTests.RegisterTutor(factory, client);
        var subjectId = await SeedCatalogAsync(factory);
        factory.Cv.Answer = Cv;
        var before = await client.GetStringAsync("/api/v1/tutor/onboarding/me");

        using var response = await SendAsync(client, Png);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Người Trong Cv", body.GetProperty("fullName").GetString());
        Assert.Equal("2003-03-12", body.GetProperty("dateOfBirth").GetString());
        Assert.Equal("0100000101", body.GetProperty("phoneNumber").GetString());
        Assert.Equal(subjectId, Assert.Single(body.GetProperty("subjects").EnumerateArray()).GetProperty("subjectId").GetGuid());
        Assert.Equal("CV_LEVEL", Assert.Single(body.GetProperty("levelCodes").EnumerateArray()).GetString());
        Assert.Equal(JsonValueKind.Null, body.GetProperty("teachingMethodology").ValueKind);
        Assert.Equal("image/png", Assert.Single(factory.Cv.Files).MediaType);

        Assert.True(JsonDocument.Parse(before).RootElement.GetProperty("cvAutofillEnabled").GetBoolean());
        Assert.Equal(before, await client.GetStringAsync("/api/v1/tutor/onboarding/me"));
        Assert.NotEmpty(factory.Logs.Lines);
        Assert.DoesNotContain(factory.Logs.Lines, line =>
            line.Contains("Trong Cv") || line.Contains("Bí Mật") || line.Contains("0100000101") || line.Contains("0100 000 101") || line.Contains("bi-mat.png"));
    }

    [Fact]
    public async Task Anonymous_AndOtherRoles_AreRefused()
    {
        await using var factory = await CreateFactoryAsync();
        using var client = factory.CreateApiClient();
        using var anonymous = await SendAsync(client, Png);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);

        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var learner = new ApplicationUser { Id = Guid.NewGuid(), UserName = "cv@example.test", Email = "cv@example.test", FullName = "Learner", Role = AccountRole.LEARNER, Status = AccountStatus.ACTIVE };
            Assert.True((await manager.CreateAsync(learner, "password")).Succeeded);
        }
        using var login = await SessionEndpointTests.Post(client, "login", new { email = "cv@example.test", password = "password" });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        using var forbidden = await SendAsync(client, Png);
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
        Assert.Empty(factory.Cv.Files);
    }

    [Fact]
    public async Task BadRequests_AreRefused_WithoutCallingTheServiceOrUsingATry()
    {
        await using var factory = await CreateFactoryAsync();
        using var client = factory.CreateApiClient();
        await OnboardingContractTests.RegisterTutor(factory, client);
        factory.Cv.Answer = Cv;

        await AssertProblemAsync(client, null, true, 400, "file_missing");
        await AssertProblemAsync(client, Png, false, 400, "consent_required");
        await AssertProblemAsync(client, [], true, 422, "file_empty");
        await AssertProblemAsync(client, "MZ program"u8.ToArray(), true, 422, "file_type_unsupported");
        await AssertProblemAsync(client, "%PDF-1.7 broken"u8.ToArray(), true, 422, "file_unreadable");
        await AssertProblemAsync(client, new byte[ICvFileInspector.MaximumBytes + 1], true, 413, "file_too_large");
        Assert.Empty(factory.Cv.Files);

        for (var i = 0; i < ExtractTutorCvHandler.MaximumPerDay; i++)
        {
            using var allowed = await SendAsync(client, Png);
            Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        }
        using var blocked = await SendAsync(client, Png);
        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
        Assert.NotNull(blocked.Headers.RetryAfter);
        Assert.Equal("daily_limit_reached", (await blocked.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString());
        Assert.Equal(ExtractTutorCvHandler.MaximumPerDay, factory.Cv.Files.Count);
    }

    [Theory]
    [InlineData(TutorProfileStatus.PENDING_REVIEW)]
    [InlineData(TutorProfileStatus.APPROVED)]
    public async Task ProfileThatCannotBeEdited_IsRefused(TutorProfileStatus status)
    {
        await using var factory = await CreateFactoryAsync();
        using var client = factory.CreateApiClient();
        await OnboardingContractTests.RegisterTutor(factory, client);
        await client.GetStringAsync("/api/v1/tutor/onboarding/me");
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            await db.TutorProfiles.ExecuteUpdateAsync(set => set.SetProperty(profile => profile.Status, status));
        }

        await AssertProblemAsync(client, Png, true, 409, "profile_not_editable");
        Assert.Empty(factory.Cv.Files);
    }

    [Fact]
    public async Task ServiceFailures_AreReported()
    {
        await using var factory = await CreateFactoryAsync();
        using var client = factory.CreateApiClient();
        await OnboardingContractTests.RegisterTutor(factory, client);

        factory.Cv.Failure = CvExtractionFailure.Timeout;
        await AssertProblemAsync(client, Png, true, 504, "cv_service_timeout");
        factory.Cv.Failure = CvExtractionFailure.InvalidResponse;
        await AssertProblemAsync(client, Png, true, 503, "cv_service_unavailable");

        factory.Cv.IsConfigured = false;
        await AssertProblemAsync(client, Png, true, 503, "cv_service_unavailable");
        Assert.Equal(2, factory.Cv.Files.Count);
        var me = await client.GetFromJsonAsync<JsonElement>("/api/v1/tutor/onboarding/me");
        Assert.False(me.GetProperty("cvAutofillEnabled").GetBoolean());
    }

    [Fact]
    public async Task RuntimeOperation_MatchesThePublishedContract()
    {
        await using var factory = await CreateFactoryAsync();
        using var client = factory.CreateApiClient();
        var actual = JsonNode.Parse(await client.GetStringAsync("/openapi/v1.json"))!;
        var planned = JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "Contracts", "cv-autofill.json")))!;
        var generated = actual["paths"]![Url]!["post"]!;
        var contract = planned["paths"]![Url]!["post"]!;

        Assert.Equal(contract["operationId"]!.GetValue<string>(), generated["operationId"]!.GetValue<string>());
        Assert.Equal(Keys(contract["responses"]!), Keys(generated["responses"]!));
        Assert.Equal(Keys(planned["components"]!["schemas"]!["CvSuggestions"]!["properties"]!),
            Keys(actual["components"]!["schemas"]!["CvSuggestions"]!["properties"]!));
    }

    private static string[] Keys(JsonNode node) => node.AsObject().Select(pair => pair.Key).Order().ToArray();

    private Task<ApiWebApplicationFactory> CreateFactoryAsync() =>
        postgres.CreateFactoryAsync(redisConnectionString: redis.ConnectionString);

    private static async Task<Guid> SeedCatalogAsync(ApiWebApplicationFactory factory)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var now = DateTimeOffset.UtcNow;
        var subject = new Subject { Id = Guid.NewGuid(), Name = "Môn thử CV", CreatedAt = now, UpdatedAt = now };
        db.Subjects.AddRange(subject, new Subject { Id = Guid.NewGuid(), Name = "Môn đã ẩn", IsActive = false, CreatedAt = now, UpdatedAt = now });
        db.Set<TeachingLevel>().Add(new TeachingLevel { Code = "CV_LEVEL", Name = "Cấp thử" });
        await db.SaveChangesAsync();
        return subject.Id;
    }

    private static async Task AssertProblemAsync(HttpClient client, byte[]? file, bool consent, int status, string code)
    {
        using var response = await SendAsync(client, file, consent);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((status, code), ((int)response.StatusCode, body.GetProperty("code").GetString()));
        // The form shows this title, so the generic server-error text must not replace it.
        Assert.Contains("CV", body.GetProperty("title").GetString());
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, byte[]? file, bool consent = true)
    {
        var csrf = await client.GetFromJsonAsync<JsonElement>("/api/v1/auth/csrf");
        var form = new MultipartFormDataContent { { new StringContent(consent ? "true" : "false"), "consent" } };
        if (file is not null)
        {
            var part = new ByteArrayContent(file);
            part.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
            form.Add(part, "file", "bi-mat.png");
        }
        using var request = new HttpRequestMessage(HttpMethod.Post, Url) { Content = form };
        request.Headers.Add("X-CSRF-TOKEN", csrf.GetProperty("requestToken").GetString());
        return await client.SendAsync(request);
    }
}
