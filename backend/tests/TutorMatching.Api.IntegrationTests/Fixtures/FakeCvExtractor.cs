using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;
using TutorMatching.Application.Tutors;

namespace TutorMatching.Api.IntegrationTests.Fixtures;

/// <summary>Stands in for Gemini so tests never send anything out, even when a developer key is set.</summary>
public sealed class FakeCvExtractor : ICvExtractor
{
    public bool IsConfigured { get; set; } = true;
    public CvExtraction? Answer { get; set; }
    public CvExtractionFailure Failure { get; set; } = CvExtractionFailure.Unavailable;
    public ConcurrentQueue<CvFile> Files { get; } = [];

    public Task<CvExtraction> ExtractAsync(CvFile file, IReadOnlyList<string> subjectNames,
        IReadOnlyDictionary<string, string> levelNamesByCode, CancellationToken cancellationToken = default)
    {
        Files.Enqueue(file);
        return Answer is null ? throw new CvExtractionException(Failure) : Task.FromResult(Answer);
    }
}

/// <summary>Keeps everything the application logs, to prove that private content stays out.</summary>
public sealed class CapturedLogs : ILoggerProvider, ILogger
{
    public ConcurrentQueue<string> Lines { get; } = [];
    public ILogger CreateLogger(string categoryName) => this;
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public bool IsEnabled(LogLevel logLevel) => true;
    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
        Lines.Enqueue($"{formatter(state, exception)} {exception}");
    public void Dispose() { }
}
