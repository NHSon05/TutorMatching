using System.Net;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using TutorMatching.Application.Tutors;
using TutorMatching.Infrastructure.Tutors;

namespace TutorMatching.Application.UnitTests.Tutors;

public sealed class GeminiCvExtractorTests
{
    private const string Answer = """
        {"fullName":"Nguyễn Văn Mẫu","dateOfBirth":null,"phoneNumber":null,"languages":[],"subjects":["Toán học"],"teachingLevels":["PRIMARY"],
        "educationType":"STUDYING","schoolName":null,"degree":null,"specialization":null,"yearOfStudy":2,"experienceYears":null,
        "certifications":[{"name":"IELTS 7.0","issuer":null,"issueYear":2024}],"bio":null,"teachingMethodology":null,"achievementsAndResults":null}
        """;

    [Theory]
    [InlineData("application/pdf", "document")]
    [InlineData("image/png", "image")]
    public async Task ReadsTheAnswer_AndAsksGeminiNotToStoreAnything(string mediaType, string partType)
    {
        JsonNode? sent = null;
        string? key = null;
        var extractor = Create(async request =>
        {
            Assert.Equal("https://generativelanguage.googleapis.com/v1beta/interactions", request.RequestUri!.AbsoluteUri);
            key = request.Headers.GetValues("x-goog-api-key").Single();
            sent = JsonNode.Parse(await request.Content!.ReadAsStringAsync());
            return Reply(Answer);
        });

        var result = await RunAsync(extractor, mediaType);

        Assert.Equal("Nguyễn Văn Mẫu", result.FullName);
        Assert.Null(result.DateOfBirth);
        Assert.Equal(2, result.YearOfStudy);
        Assert.Equal(new CvCertification("IELTS 7.0", null, 2024), Assert.Single(result.Certifications));
        Assert.Equal("test-key", key);
        Assert.False(sent!["store"]!.GetValue<bool>());
        Assert.Equal(partType, sent["input"]![0]!["type"]!.GetValue<string>());
        Assert.Equal("AQID", sent["input"]![0]!["data"]!.GetValue<string>());
        Assert.Equal("Toán học", sent["response_format"]!["schema"]!["properties"]!["subjects"]!["items"]!["enum"]![0]!.GetValue<string>());
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.ServiceUnavailable)]
    [InlineData(HttpStatusCode.Unauthorized)]
    public async Task Refusal_IsUnavailable(HttpStatusCode status) =>
        await AssertFailsAsync(CvExtractionFailure.Unavailable,
            _ => Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent("private detail") }));

    [Fact]
    public async Task NetworkError_IsUnavailable() =>
        await AssertFailsAsync(CvExtractionFailure.Unavailable, _ => throw new HttpRequestException("down"));

    [Fact]
    public async Task SlowAnswer_IsATimeout()
    {
        var extractor = Create(async _ => { await Task.Delay(TimeSpan.FromSeconds(10)); return Reply(Answer); }, TimeSpan.FromMilliseconds(50));
        var exception = await Assert.ThrowsAsync<CvExtractionException>(() => RunAsync(extractor));
        Assert.Equal(CvExtractionFailure.Timeout, exception.Failure);
    }

    [Theory]
    [InlineData("not json at all")]
    [InlineData("{}")]
    [InlineData("""{"status":"incomplete","steps":[]}""")]
    [InlineData("""{"status":"completed","steps":[]}""")]
    [InlineData("""{"status":"completed","steps":[{"type":"model_output","content":[{"type":"text","text":"Nguyễn Văn Mẫu {"}]}]}""")]
    [InlineData("""{"status":"completed","steps":"wrong"}""")]
    public async Task UnusableAnswer_IsInvalid_AndDoesNotQuoteTheCv(string reply)
    {
        var exception = await AssertFailsAsync(CvExtractionFailure.InvalidResponse,
            _ => Task.FromResult(new HttpResponseMessage { Content = new StringContent(reply) }));
        Assert.Null(exception.InnerException);
        Assert.DoesNotContain("Nguyễn", exception.ToString());
    }

    [Fact]
    public async Task CallerCancelling_IsNotReportedAsATimeout()
    {
        using var source = new CancellationTokenSource();
        var extractor = Create(async _ => { await source.CancelAsync(); await Task.Delay(TimeSpan.FromSeconds(10), source.Token); return Reply(Answer); });
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => RunAsync(extractor, cancellationToken: source.Token));
    }

    private static async Task<CvExtractionException> AssertFailsAsync(CvExtractionFailure failure, Func<HttpRequestMessage, Task<HttpResponseMessage>> reply)
    {
        var exception = await Assert.ThrowsAsync<CvExtractionException>(() => RunAsync(Create(reply)));
        Assert.Equal(failure, exception.Failure);
        return exception;
    }

    private static Task<CvExtraction> RunAsync(GeminiCvExtractor extractor, string mediaType = "application/pdf", CancellationToken cancellationToken = default) =>
        extractor.ExtractAsync(new CvFile([1, 2, 3], mediaType), ["Toán học"], new Dictionary<string, string> { ["PRIMARY"] = "Tiểu học" }, cancellationToken);

    private static GeminiCvExtractor Create(Func<HttpRequestMessage, Task<HttpResponseMessage>> reply, TimeSpan? timeout = null) =>
        new(new HttpClient(new StubHandler(reply)) { BaseAddress = GeminiCvExtractor.BaseAddress, Timeout = timeout ?? GeminiCvExtractor.Timeout },
            Options.Create(new GeminiOptions { ApiKey = "test-key" }), NullLogger<GeminiCvExtractor>.Instance);

    private static HttpResponseMessage Reply(string text) => new()
    {
        Content = new StringContent(JsonSerializer.Serialize(new
        {
            status = "completed",
            steps = new[] { new { type = "model_output", content = new[] { new { type = "text", text } } } }
        }))
    };

    private sealed class StubHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> reply) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            reply(request).WaitAsync(cancellationToken);
    }
}
