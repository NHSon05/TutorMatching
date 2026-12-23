using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using TutorMatching.Api.IntegrationTests.Fixtures;

namespace TutorMatching.Api.IntegrationTests.Hiring;

[Collection("PostgreSQL API")]
public sealed class HirePaymentEndpointTests(PostgreSqlFixture postgres)
{
    private static async Task<HttpResponseMessage> PostJsonWithCsrfAsync(
        HttpClient client,
        string url,
        JsonObject? body = null,
        Guid? idempotencyKey = null)
    {
        using var message = new HttpRequestMessage(HttpMethod.Post, url);
        if (body is not null)
        {
            message.Content = JsonContent.Create(body);
        }

        if (idempotencyKey.HasValue)
        {
            message.Headers.Add("Idempotency-Key", idempotencyKey.Value.ToString());
        }

        var token = await client.GetFromJsonAsync<JsonObject>("/api/v1/auth/csrf");
        message.Headers.Add(token!["headerName"]!.GetValue<string>(), token["requestToken"]!.GetValue<string>());
        return await client.SendAsync(message);
    }

    [Fact]
    public async Task InitiatePayment_IdempotentReplay_AndConfirmPayment_UnlocksCompletion()
    {
        await using var f = await HiringFixture.CreateAsync(postgres);
        using var learner = await f.CreateClientAsync(f.Learner);
        using var tutor = await f.CreateClientAsync(f.Tutor);

        var payload = CreateHireRequestTests.CoursePayload(f);
        using var createdResp = await CreateHireRequestTests.Send(learner, payload, Guid.NewGuid());
        Assert.Equal(HttpStatusCode.Created, createdResp.StatusCode);
        var created = (await createdResp.Content.ReadFromJsonAsync<JsonObject>())!;
        var requestId = created["id"]!.GetValue<string>();

        using var acceptResp = await PostJsonWithCsrfAsync(
            tutor,
            $"/api/v1/hire-requests/{requestId}/accept",
            new JsonObject
            {
                ["expectedVersion"] = created["version"]!.GetValue<string>(),
                ["proposalSequence"] = null
            });
        Assert.Equal(HttpStatusCode.OK, acceptResp.StatusCode);
        var accepted = (await acceptResp.Content.ReadFromJsonAsync<JsonObject>())!;

        // Attempting to complete before payment must return 409 payment_required
        using var prematureComplete = await PostJsonWithCsrfAsync(
            learner,
            $"/api/v1/hire-requests/{requestId}/complete",
            new JsonObject
            {
                ["expectedVersion"] = accepted["version"]!.GetValue<string>(),
                ["confirmed"] = true,
                ["reason"] = "Hoàn tất sớm"
            });
        Assert.Equal(HttpStatusCode.Conflict, prematureComplete.StatusCode);
        var prematureProblem = (await prematureComplete.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal("payment_required", prematureProblem["code"]!.GetValue<string>());

        // Initiate VietQR sandbox payment
        var paymentKey = Guid.NewGuid();
        using var initResp = await PostJsonWithCsrfAsync(
            learner,
            $"/api/v1/hire-requests/{requestId}/payments",
            idempotencyKey: paymentKey);
        Assert.Equal(HttpStatusCode.Created, initResp.StatusCode);
        var payment = (await initResp.Content.ReadFromJsonAsync<JsonObject>())!;
        var paymentId = payment["id"]!.GetValue<string>();
        Assert.Equal("PENDING", payment["status"]!.GetValue<string>());
        Assert.Equal(180000, payment["unitPriceVnd"]!.GetValue<int>());
        Assert.Equal(8, payment["billingSessions"]!.GetValue<int>());
        Assert.Equal(1440000, payment["amountVnd"]!.GetValue<int>());
        Assert.Equal("VIETQR", payment["providerCode"]!.GetValue<string>());
        Assert.Contains("https://img.vietqr.io/image/VCB-0123456789-", payment["qrPayload"]!.GetValue<string>());

        // Idempotent replay with same Idempotency-Key returns same payment
        using var replayResp = await PostJsonWithCsrfAsync(
            learner,
            $"/api/v1/hire-requests/{requestId}/payments",
            idempotencyKey: paymentKey);
        Assert.Equal(HttpStatusCode.Created, replayResp.StatusCode);
        var replayed = (await replayResp.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal(paymentId, replayed["id"]!.GetValue<string>());

        // A retry with a fresh key reuses the outstanding PENDING checkout instead of opening a second one,
        // and requestVersion is the committed version (usable as expectedVersion).
        using var retryResp = await PostJsonWithCsrfAsync(
            learner,
            $"/api/v1/hire-requests/{requestId}/payments",
            idempotencyKey: Guid.NewGuid());
        Assert.Equal(HttpStatusCode.Created, retryResp.StatusCode);
        var retried = (await retryResp.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal(paymentId, retried["id"]!.GetValue<string>());
        var detailWhilePending = await learner.GetFromJsonAsync<JsonObject>($"/api/v1/hire-requests/{requestId}");
        Assert.Equal(detailWhilePending!["version"]!.GetValue<string>(), retried["requestVersion"]!.GetValue<string>());
        Assert.Equal(1, await f.WithDbAsync(db => db.HirePayments.CountAsync()));

        // The learner reports the transfer; that alone never makes it paid.
        using var reportResp = await PostJsonWithCsrfAsync(
            learner,
            $"/api/v1/hire-requests/{requestId}/payments/{paymentId}/confirm");
        Assert.Equal(HttpStatusCode.OK, reportResp.StatusCode);
        var reported = (await reportResp.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal("AWAITING_CONFIRMATION", reported["status"]!.GetValue<string>());
        Assert.Null(reported["paidAt"]);
        var tutorView = await tutor.GetFromJsonAsync<JsonObject>($"/api/v1/hire-requests/{requestId}");
        Assert.Contains(tutorView!["allowedActions"]!.AsArray(), a => a!.GetValue<string>() == "confirmTransfer");

        // Only the tutor may resolve it; "not received" reopens the checkout.
        var receiptUrl = $"/api/v1/hire-requests/{requestId}/payments/{paymentId}/receipt";
        using var learnerReceipt = await PostJsonWithCsrfAsync(learner, receiptUrl, new JsonObject { ["received"] = true });
        Assert.Equal(HttpStatusCode.Forbidden, learnerReceipt.StatusCode);
        using var deniedResp = await PostJsonWithCsrfAsync(tutor, receiptUrl, new JsonObject { ["received"] = false });
        Assert.Equal("PENDING", (await deniedResp.Content.ReadFromJsonAsync<JsonObject>())!["status"]!.GetValue<string>());
        using var againResp = await PostJsonWithCsrfAsync(learner, $"/api/v1/hire-requests/{requestId}/payments/{paymentId}/confirm");
        Assert.Equal(HttpStatusCode.OK, againResp.StatusCode);
        using var confirmResp = await PostJsonWithCsrfAsync(tutor, receiptUrl, new JsonObject { ["received"] = true });
        Assert.Equal(HttpStatusCode.OK, confirmResp.StatusCode);
        var confirmed = (await confirmResp.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal("PAID", confirmed["status"]!.GetValue<string>());
        Assert.NotNull(confirmed["paidAt"]);

        // Confirming an already-paid payment again is rejected.
        using var reconfirmResp = await PostJsonWithCsrfAsync(tutor, receiptUrl, new JsonObject { ["received"] = true });
        Assert.Equal(HttpStatusCode.Conflict, reconfirmResp.StatusCode);

        // Both learner and tutor can view payment details
        var tutorPayments = await tutor.GetFromJsonAsync<JsonObject>($"/api/v1/hire-requests/{requestId}/payments");
        Assert.Equal("PAID", tutorPayments!["paymentStatus"]!.GetValue<string>());
        Assert.Single(tutorPayments["items"]!.AsArray());

        var detailAfterPay = await learner.GetFromJsonAsync<JsonObject>($"/api/v1/hire-requests/{requestId}");
        Assert.Equal("PAID", detailAfterPay!["paymentStatus"]!.GetValue<string>());

        // Paid but not taught: completion waits for every lesson.
        var completeBody = new JsonObject
        {
            ["expectedVersion"] = detailAfterPay["version"]!.GetValue<string>(),
            ["confirmed"] = true,
        };
        using var untaught = await PostJsonWithCsrfAsync(learner, $"/api/v1/hire-requests/{requestId}/complete", completeBody);
        Assert.Equal("sessions_incomplete", (await untaught.Content.ReadFromJsonAsync<JsonObject>())!["code"]!.GetValue<string>());
        await f.SettleSessionsAsync();

        // Complete hire request now succeeds
        using var completeResp = await PostJsonWithCsrfAsync(
            learner,
            $"/api/v1/hire-requests/{requestId}/complete",
            new JsonObject
            {
                ["expectedVersion"] = detailAfterPay["version"]!.GetValue<string>(),
                ["confirmed"] = true,
                ["reason"] = "Khóa học đã kết thúc tốt đẹp"
            });
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);
        var completed = (await completeResp.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal("COMPLETED", completed["status"]!.GetValue<string>());

        await f.WithDbAsync(async db =>
        {
            Assert.True(await db.Notifications.AnyAsync(n =>
                n.UserId == f.Learner.Id && n.TypeCode == "HIRE_PAYMENT_COMPLETED"));
            return true;
        });
    }

    [Fact]
    public async Task CourseHireRequest_UsesCourseSessionCount_AndRejectsNonOwnerPayment()
    {
        await using var f = await HiringFixture.CreateAsync(postgres);
        using var learner = await f.CreateClientAsync(f.Learner);
        using var otherLearner = await f.CreateClientAsync(f.OtherLearner);
        using var tutor = await f.CreateClientAsync(f.Tutor);

        var payload = CreateHireRequestTests.Payload(f);
        payload["courseId"] = f.CourseId.ToString();
        payload["priceVnd"] = HiringFixture.CoursePriceVnd;
        payload["expectedListedPriceVnd"] = HiringFixture.CoursePriceVnd;
        payload["sessionsPerWeek"] = 3;
        payload["schedules"] = new JsonArray(
            new JsonObject { ["dayOfWeek"] = 1, ["startTime"] = "18:00", ["endTime"] = "19:00" },
            new JsonObject { ["dayOfWeek"] = 3, ["startTime"] = "18:00", ["endTime"] = "19:00" },
            new JsonObject { ["dayOfWeek"] = 5, ["startTime"] = "18:00", ["endTime"] = "19:00" });

        using var createdResp = await CreateHireRequestTests.Send(learner, payload, Guid.NewGuid());
        Assert.Equal(HttpStatusCode.Created, createdResp.StatusCode);
        var created = (await createdResp.Content.ReadFromJsonAsync<JsonObject>())!;
        var requestId = created["id"]!.GetValue<string>();

        using var acceptResp = await PostJsonWithCsrfAsync(
            tutor,
            $"/api/v1/hire-requests/{requestId}/accept",
            new JsonObject
            {
                ["expectedVersion"] = created["version"]!.GetValue<string>(),
                ["proposalSequence"] = null
            });
        Assert.Equal(HttpStatusCode.OK, acceptResp.StatusCode);

        // Tutor cannot initiate payment (role LEARNER required)
        using var tutorPayAttempt = await PostJsonWithCsrfAsync(
            tutor,
            $"/api/v1/hire-requests/{requestId}/payments",
            idempotencyKey: Guid.NewGuid());
        Assert.Equal(HttpStatusCode.Forbidden, tutorPayAttempt.StatusCode);

        // Other learner gets 404
        using var otherLearnerAttempt = await PostJsonWithCsrfAsync(
            otherLearner,
            $"/api/v1/hire-requests/{requestId}/payments",
            idempotencyKey: Guid.NewGuid());
        Assert.Equal(HttpStatusCode.NotFound, otherLearnerAttempt.StatusCode);

        // Owner learner initiates payment -> uses Course.SessionCount (8) instead of 3 * 4 = 12
        using var ownerPayResp = await PostJsonWithCsrfAsync(
            learner,
            $"/api/v1/hire-requests/{requestId}/payments",
            idempotencyKey: Guid.NewGuid());
        Assert.Equal(HttpStatusCode.Created, ownerPayResp.StatusCode);
        var payment = (await ownerPayResp.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal(8, payment["billingSessions"]!.GetValue<int>());
        Assert.Equal(8 * HiringFixture.CoursePriceVnd, payment["amountVnd"]!.GetValue<int>());
    }

    [Fact]
    public async Task CashPayment_IsConfirmedByTutorOnly_AndUnlocksCompletion()
    {
        await using var f = await HiringFixture.CreateAsync(postgres);
        using var learner = await f.CreateClientAsync(f.Learner);
        using var tutor = await f.CreateClientAsync(f.Tutor);

        var payload = CreateHireRequestTests.Payload(f);
        payload["paymentMethod"] = "CASH";
        using var createdResp = await CreateHireRequestTests.Send(learner, payload, Guid.NewGuid());
        Assert.Equal(HttpStatusCode.Created, createdResp.StatusCode);
        var created = (await createdResp.Content.ReadFromJsonAsync<JsonObject>())!;
        var requestId = created["id"]!.GetValue<string>();
        using var acceptResp = await PostJsonWithCsrfAsync(tutor, $"/api/v1/hire-requests/{requestId}/accept",
            new JsonObject { ["expectedVersion"] = created["version"]!.GetValue<string>(), ["proposalSequence"] = null });
        Assert.Equal(HttpStatusCode.OK, acceptResp.StatusCode);

        var learnerDetail = await learner.GetFromJsonAsync<JsonObject>($"/api/v1/hire-requests/{requestId}");
        Assert.Equal("CASH", learnerDetail!["paymentMethod"]!.GetValue<string>());
        Assert.DoesNotContain(learnerDetail["allowedActions"]!.AsArray(), a => a!.GetValue<string>() is "pay" or "confirmCash");

        // Cash has no VietQR checkout, and only the tutor (who receives the money) may confirm it.
        using var qrResp = await PostJsonWithCsrfAsync(learner, $"/api/v1/hire-requests/{requestId}/payments",
            idempotencyKey: Guid.NewGuid());
        Assert.Equal(HttpStatusCode.Conflict, qrResp.StatusCode);
        using var learnerCash = await PostJsonWithCsrfAsync(learner, $"/api/v1/hire-requests/{requestId}/payments/cash-confirmation");
        Assert.Equal(HttpStatusCode.Forbidden, learnerCash.StatusCode);

        // Nothing is owed until a lesson was attended; three lessons then add up to one receipt.
        using var tooEarly = await PostJsonWithCsrfAsync(tutor, $"/api/v1/hire-requests/{requestId}/payments/cash-confirmation");
        Assert.Equal("nothing_to_bill", (await tooEarly.Content.ReadFromJsonAsync<JsonObject>())!["code"]!.GetValue<string>());
        await f.AddAttendedLessonsAsync(3);
        var tutorDetail = await tutor.GetFromJsonAsync<JsonObject>($"/api/v1/hire-requests/{requestId}");
        Assert.Equal(3, tutorDetail!["unpaidLessons"]!.GetValue<int>());
        Assert.Contains(tutorDetail["allowedActions"]!.AsArray(), a => a!.GetValue<string>() == "confirmCash");
        Assert.DoesNotContain(tutorDetail["allowedActions"]!.AsArray(), a => a!.GetValue<string>() is "complete" or "issueBill");
        using var cashResp = await PostJsonWithCsrfAsync(tutor, $"/api/v1/hire-requests/{requestId}/payments/cash-confirmation");
        Assert.Equal(HttpStatusCode.OK, cashResp.StatusCode);
        var cash = (await cashResp.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal("PAID", cash["status"]!.GetValue<string>());
        Assert.Equal("CASH", cash["providerCode"]!.GetValue<string>());
        Assert.Equal(450000, cash["amountVnd"]!.GetValue<int>());

        using var again = await PostJsonWithCsrfAsync(tutor, $"/api/v1/hire-requests/{requestId}/payments/cash-confirmation");
        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);

        var paid = await learner.GetFromJsonAsync<JsonObject>($"/api/v1/hire-requests/{requestId}");
        Assert.Equal("PAID", paid!["paymentStatus"]!.GetValue<string>());
        Assert.Contains(paid["allowedActions"]!.AsArray(), a => a!.GetValue<string>() == "complete");
    }

    [Fact]
    public async Task TutorIssuesOneBillForTheLessonsThatAddedUp()
    {
        await using var f = await HiringFixture.CreateAsync(postgres);
        using var learner = await f.CreateClientAsync(f.Learner);
        using var tutor = await f.CreateClientAsync(f.Tutor);
        using var createdResp = await CreateHireRequestTests.Send(learner, CreateHireRequestTests.Payload(f), Guid.NewGuid());
        var created = (await createdResp.Content.ReadFromJsonAsync<JsonObject>())!;
        var url = $"/api/v1/hire-requests/{created["id"]}";
        using var acceptResp = await PostJsonWithCsrfAsync(tutor, url + "/accept",
            new JsonObject { ["expectedVersion"] = created["version"]!.GetValue<string>(), ["proposalSequence"] = null });
        Assert.Equal(HttpStatusCode.OK, acceptResp.StatusCode);
        async Task<JsonObject> Post(HttpClient client, string path, HttpStatusCode expected, JsonObject? body = null, bool key = false)
        {
            using var response = await PostJsonWithCsrfAsync(client, url + path, body, key ? Guid.NewGuid() : null);
            Assert.Equal(expected, response.StatusCode);
            return (await response.Content.ReadFromJsonAsync<JsonObject>())!;
        }
        async Task<(int Unpaid, string[] Actions)> View(HttpClient client)
        {
            var detail = (await client.GetFromJsonAsync<JsonObject>(url))!;
            return (detail["unpaidLessons"]!.GetValue<int>(), detail["allowedActions"]!.AsArray().Select(a => a!.GetValue<string>()).ToArray());
        }

        await f.AddAttendedLessonsAsync(2);
        Assert.Equal("bill_not_issued", (await Post(learner, "/payments", HttpStatusCode.Conflict, key: true))["code"]!.GetValue<string>());
        Assert.DoesNotContain("pay", (await View(learner)).Actions);
        Assert.Contains("issueBill", (await View(tutor)).Actions);
        using (var stranger = await f.CreateClientAsync(f.OtherTutor)) await Post(stranger, "/payments", HttpStatusCode.NotFound, key: true);

        var bill = await Post(tutor, "/payments", HttpStatusCode.Created, key: true);
        Assert.Equal((2, 300000), (bill["billingSessions"]!.GetValue<int>(), bill["amountVnd"]!.GetValue<int>()));
        Assert.True(await f.WithDbAsync(db => db.Notifications.AnyAsync(n => n.UserId == f.Learner.Id && n.TypeCode == "HIRE_PAYMENT_UPDATED")));
        // Both sides reopen the same bill.
        foreach (var client in new[] { tutor, learner })
            Assert.Equal(bill["id"]!.GetValue<string>(), (await Post(client, "/payments", HttpStatusCode.Created, key: true))["id"]!.GetValue<string>());
        Assert.Contains("pay", (await View(learner)).Actions);

        await Post(learner, $"/payments/{bill["id"]}/confirm", HttpStatusCode.OK);
        Assert.DoesNotContain("issueBill", (await View(tutor)).Actions);
        await Post(tutor, $"/payments/{bill["id"]}/receipt", HttpStatusCode.OK, new JsonObject { ["received"] = true });
        Assert.Equal(0, (await View(tutor)).Unpaid);
        Assert.Contains("complete", (await View(learner)).Actions);
        Assert.Equal("nothing_to_bill", (await Post(tutor, "/payments", HttpStatusCode.Conflict, key: true))["code"]!.GetValue<string>());

        await f.AddAttendedLessonsAsync(1);
        var next = await Post(tutor, "/payments", HttpStatusCode.Created, key: true);
        Assert.Equal((1, bill["transferReference"] + " L2"), (next["billingSessions"]!.GetValue<int>(), next["transferReference"]!.GetValue<string>()));

        // Two more lessons before that bill was paid: billing again adds them up, and the learner sees only the new bill.
        await f.AddAttendedLessonsAsync(2);
        Assert.Equal(next["id"]!.GetValue<string>(), (await Post(learner, "/payments", HttpStatusCode.Created, key: true))["id"]!.GetValue<string>());
        var total = await Post(tutor, "/payments", HttpStatusCode.Created, key: true);
        Assert.Equal((3, 450000), (total["billingSessions"]!.GetValue<int>(), total["amountVnd"]!.GetValue<int>()));
        Assert.Equal(total["id"]!.GetValue<string>(), (await Post(learner, "/payments", HttpStatusCode.Created, key: true))["id"]!.GetValue<string>());
        await Post(learner, $"/payments/{next["id"]}/confirm", HttpStatusCode.Conflict);
        await Post(learner, $"/payments/{total["id"]}/confirm", HttpStatusCode.OK);
    }
}
