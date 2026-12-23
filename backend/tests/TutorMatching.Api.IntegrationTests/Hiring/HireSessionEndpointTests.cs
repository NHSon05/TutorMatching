using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using TutorMatching.Api.IntegrationTests.Fixtures;

namespace TutorMatching.Api.IntegrationTests.Hiring;

[Collection("PostgreSQL API")]
public sealed class HireSessionEndpointTests(PostgreSqlFixture postgres)
{
    private static async Task<HttpResponseMessage> Send(HttpClient client, HttpMethod method, string url, JsonObject? body = null, bool key = false)
    {
        using var message = new HttpRequestMessage(method, "/api/v1/" + url);
        if (body is not null) message.Content = JsonContent.Create(body);
        if (key) message.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString());
        var token = await client.GetFromJsonAsync<JsonObject>("/api/v1/auth/csrf");
        message.Headers.Add(token!["headerName"]!.GetValue<string>(), token["requestToken"]!.GetValue<string>());
        return await client.SendAsync(message);
    }

    private static async Task<JsonObject> Ok(HttpClient client, string url, JsonObject? body = null, bool key = false)
    {
        using var response = await Send(client, HttpMethod.Post, url, body, key);
        Assert.True(response.IsSuccessStatusCode, $"{url}: {response.StatusCode} {await response.Content.ReadAsStringAsync()}");
        return (await response.Content.ReadFromJsonAsync<JsonObject>())!;
    }

    private static async Task Conflict(string code, HttpClient client, string url, JsonObject? body = null, bool key = false)
    {
        using var response = await Send(client, HttpMethod.Post, url, body, key);
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(code, (await response.Content.ReadFromJsonAsync<JsonObject>())!["code"]!.GetValue<string>());
    }

    private static async Task<(string Url, JsonObject Accepted)> AcceptedAsync(HiringFixture f, HttpClient learner, HttpClient tutor)
    {
        using var created = await CreateHireRequestTests.Send(learner, CreateHireRequestTests.CoursePayload(f), Guid.NewGuid());
        var request = (await created.Content.ReadFromJsonAsync<JsonObject>())!;
        var url = $"hire-requests/{request["id"]}";
        return (url, await Ok(tutor, url + "/accept",
            new JsonObject { ["expectedVersion"] = request["version"]!.GetValue<string>(), ["proposalSequence"] = null }));
    }

    [Fact]
    public async Task TutorCreatesLearnerConfirmsTutorCompletesThenCancellationOwesTheRest()
    {
        await using var f = await HiringFixture.CreateAsync(postgres);
        var learner = await f.CreateClientAsync(f.Learner);
        var tutor = await f.CreateClientAsync(f.Tutor);
        var (url, _) = await AcceptedAsync(f, learner, tutor);

        var detail = (await learner.GetFromJsonAsync<JsonObject>("/api/v1/" + url))!;
        Assert.Null(detail["sessions"]);
        var lesson = DateOnly.Parse(detail["currentTerms"]!["startDate"]!.GetValue<string>()).AddDays(1);
        JsonObject Lesson(int plusDays, string start = "18:00") => new() { ["date"] = lesson.AddDays(plusDays).ToString("yyyy-MM-dd"), ["startTime"] = start };
        await Conflict("payment_required", tutor, url + "/sessions", Lesson(0));

        var payment = await Ok(learner, url + "/payments", key: true);
        await Ok(learner, $"{url}/payments/{payment["id"]}/confirm");
        Assert.Equal(1, (await tutor.GetFromJsonAsync<JsonObject>("/api/v1/tutor/overview"))!["paymentsToConfirm"]!.GetValue<int>());
        await Conflict("payment_unresolved", learner, url + "/cancel", await Close(learner, url));
        await Ok(tutor, $"{url}/payments/{payment["id"]}/receipt", new JsonObject { ["received"] = true });

        using (var byLearner = await Send(learner, HttpMethod.Post, url + "/sessions", Lesson(0)))
            Assert.Equal(HttpStatusCode.Forbidden, byLearner.StatusCode);
        await Conflict("session_invalid", tutor, url + "/sessions", Lesson(0, "25:00"));
        await Ok(tutor, url + "/sessions", Lesson(7));
        await Ok(tutor, url + "/sessions", Lesson(0));
        await Conflict("session_overlap", tutor, url + "/sessions", Lesson(0, "18:30"));
        detail = (await tutor.GetFromJsonAsync<JsonObject>("/api/v1/" + url))!;
        Assert.Equal(8, detail["paidSessions"]!.GetValue<int>());
        Assert.Contains(detail["allowedActions"]!.AsArray(), a => a!.GetValue<string>() == "addSession");
        var sessions = detail["sessions"]!.AsArray(); // Numbered by date, whatever order they were created in.
        Assert.Equal([(1, lesson.ToString("yyyy-MM-dd")), (2, lesson.AddDays(7).ToString("yyyy-MM-dd"))],
            sessions.Select(s => (s!["sequence"]!.GetValue<int>(), s["date"]!.GetValue<string>())));
        Assert.Equal("19:00", sessions[0]!["endTime"]!.GetValue<string>());
        using (var removed = await Send(tutor, HttpMethod.Delete, $"{url}/sessions/{sessions[1]!["id"]}"))
            Assert.Equal(HttpStatusCode.OK, removed.StatusCode);
        Assert.Equal(1, await f.WithDbAsync(db => db.HireSessions.CountAsync()));
        var first = $"{url}/sessions/{sessions[0]!["id"]}";

        // Land on the evening of the first lesson (19:00 in Vietnam is 12:00 UTC); old sign-ins have expired by then.
        f.Factory.Clock.Advance(new DateTimeOffset(lesson.ToDateTime(new TimeOnly(12, 0)), TimeSpan.Zero) - f.Factory.Clock.GetUtcNow());
        learner.Dispose(); tutor.Dispose();
        using var learnerLater = await f.CreateClientAsync(f.Learner);
        using var tutorLater = await f.CreateClientAsync(f.Tutor);

        var overview = (await tutorLater.GetFromJsonAsync<JsonObject>("/api/v1/tutor/overview"))!;
        Assert.Equal((1, 0, 0), (overview["activeLearners"]!.GetValue<int>(), overview["sessionsToComplete"]!.GetValue<int>(), overview["pendingRequests"]!.GetValue<int>()));
        Assert.Equal("18:00", Assert.Single(overview["todaySessions"]!.AsArray())!["startTime"]!.GetValue<string>());

        using (var asLearner = await Send(learnerLater, HttpMethod.Post, first + "/completion"))
            Assert.Equal(HttpStatusCode.Forbidden, asLearner.StatusCode);
        using (var otherTutor = await f.CreateClientAsync(f.OtherTutor))
        using (var foreign = await Send(otherTutor, HttpMethod.Post, first + "/completion"))
            Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);
        using (var missing = await Send(tutorLater, HttpMethod.Post, $"{url}/sessions/{Guid.NewGuid()}/completion"))
            Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);

        await Conflict("session_unconfirmed", learnerLater, url + "/cancel", await Close(learnerLater, url));
        await Conflict("session_not_attended", tutorLater, first + "/completion");
        using (var asTutor = await Send(tutorLater, HttpMethod.Post, first + "/confirmation"))
            Assert.Equal(HttpStatusCode.Forbidden, asTutor.StatusCode);
        await Ok(learnerLater, first + "/confirmation");
        Assert.Equal(1, (await tutorLater.GetFromJsonAsync<JsonObject>("/api/v1/tutor/overview"))!["sessionsToComplete"]!.GetValue<int>());
        await Ok(tutorLater, first + "/completion");
        await Ok(tutorLater, url + "/sessions", Lesson(1));
        await Conflict("sessions_incomplete", learnerLater, url + "/complete", await Close(learnerLater, url));

        await Ok(tutorLater, url + "/cancel", await Close(tutorLater, url));
        var cancelled = (await learnerLater.GetFromJsonAsync<JsonObject>("/api/v1/" + url))!;
        Assert.Equal("REFUND_PENDING", cancelled["paymentStatus"]!.GetValue<string>());
        Assert.Equal(7 * HiringFixture.CoursePriceVnd, cancelled["refundAmountVnd"]!.GetValue<int>());
        Assert.Contains(cancelled["allowedActions"]!.AsArray(), a => a!.GetValue<string>() == "confirmRefund");
        await Ok(learnerLater, url + "/refund-confirmation");
        await Conflict("state_conflict", learnerLater, url + "/refund-confirmation");
        Assert.Equal("REFUNDED", await f.WithDbAsync(db => db.HireRequests.Select(r => r.PaymentStatusCode).SingleAsync()));
    }

    [Fact]
    public async Task TransferNeedsTheTutorsBankAccountAndFollowsItsChanges()
    {
        await using var f = await HiringFixture.CreateAsync(postgres);
        using var learner = await f.CreateClientAsync(f.Learner);
        using var tutor = await f.CreateClientAsync(f.Tutor);
        await f.WithDbAsync(db => db.Database.ExecuteSqlRawAsync(
            "UPDATE tutor_profiles SET bank_code = NULL, bank_account_number = NULL, bank_account_name = NULL"));
        var (url, _) = await AcceptedAsync(f, learner, tutor);
        await Conflict("tutor_bank_missing", learner, url + "/payments", key: true);
        Assert.Null((await tutor.GetFromJsonAsync<JsonObject>("/api/v1/tutor/bank-account"))!["account"]);

        static JsonObject Account(string number) => new() { ["bankCode"] = "MB", ["accountNumber"] = number, ["accountName"] = "NGUYEN VAN A" };
        using (var invalid = await Send(tutor, HttpMethod.Put, "tutor/bank-account", Account("12/../34")))
            Assert.Equal(HttpStatusCode.UnprocessableEntity, invalid.StatusCode);
        using (var forbidden = await Send(learner, HttpMethod.Put, "tutor/bank-account", Account("11112222")))
            Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);

        var version = await f.WithDbAsync(db => db.TutorProfiles.Where(p => p.Id == f.TutorProfileId).Select(p => p.Version).SingleAsync());
        foreach (var number in new[] { "11112222", "33334444" })
        {
            using var saved = await Send(tutor, HttpMethod.Put, "tutor/bank-account", Account(number));
            Assert.Equal(HttpStatusCode.NoContent, saved.StatusCode);
            var payment = await Ok(learner, url + "/payments", key: true);
            Assert.Contains($"/MB-{number}-", payment["qrPayload"]!.GetValue<string>());
        }
        Assert.Equal(1, await f.WithDbAsync(db => db.HirePayments.CountAsync()));
        // Saving the payout account is not a profile edit: it must not disturb an open profile form or approval.
        Assert.Equal(version, await f.WithDbAsync(db => db.TutorProfiles.Where(p => p.Id == f.TutorProfileId).Select(p => p.Version).SingleAsync()));
        // The public profile never exposes it.
        Assert.DoesNotContain("33334444", await learner.GetStringAsync($"/api/v1/tutors/{f.TutorProfileId}"));
    }

    private static async Task<JsonObject> Close(HttpClient client, string url) => new()
    {
        ["expectedVersion"] = (await client.GetFromJsonAsync<JsonObject>("/api/v1/" + url))!["version"]!.GetValue<string>(),
        ["confirmed"] = true, ["reason"] = "Synthetic",
    };
}
