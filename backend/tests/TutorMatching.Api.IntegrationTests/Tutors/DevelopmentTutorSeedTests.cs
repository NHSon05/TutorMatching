using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using TutorMatching.Api.IntegrationTests.Fixtures;
using TutorMatching.Domain.Tutors;
using TutorMatching.Infrastructure.Persistence;
namespace TutorMatching.Api.IntegrationTests.Tutors;
[Collection("PostgreSQL API")]
public sealed class DevelopmentTutorSeedTests(PostgreSqlFixture fixture)
{
    [Fact]
    public async Task DemoTutorsAreDiscoverableAndRerunningSeedDoesNotDuplicateOrOverwriteEdits()
    {
        await using var factory=await fixture.CreateFactoryAsync();
        await using(var scope=factory.Services.CreateAsyncScope()) {
            var seed=scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>();await seed.SeedAsync();await seed.SeedAsync();
            var db=scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            Assert.Equal(20,await db.TutorProfiles.CountAsync());
            var p=await db.TutorProfiles.FirstAsync(x=>x.Status==TutorProfileStatus.APPROVED);p.Bio="Owner edit";p.Status=TutorProfileStatus.DRAFT;await db.SaveChangesAsync();
            await seed.SeedAsync();db.ChangeTracker.Clear();
            Assert.Equal("Owner edit",(await db.TutorProfiles.SingleAsync(x=>x.Id==p.Id)).Bio);
            Assert.Equal(TutorProfileStatus.DRAFT,(await db.TutorProfiles.SingleAsync(x=>x.Id==p.Id)).Status);
        }
        using var client=factory.CreateApiClient();var page=await client.GetFromJsonAsync<JsonElement>("/api/v1/tutors");
        Assert.Equal(15,page.GetProperty("totalCount").GetInt32());
        Assert.All(page.GetProperty("items").EnumerateArray(),item=>Assert.NotEmpty(item.GetProperty("subjects").EnumerateArray()));
    }
    [Fact]
    public async Task SeedCreatesOneClassInProgressThatBothSidesCanContinue()
    {
        await using var factory = await fixture.CreateFactoryAsync();
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var seed = scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>();
            await seed.SeedAsync();
            await seed.SeedAsync();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            Assert.Equal(1, await db.HireRequests.CountAsync());
        }

        using var client = factory.CreateApiClient();
        using var login = await Demands.PublicTutorDemandMatchApiTests.PostWithCsrfAsync(client, "/api/v1/auth/login",
            new { email = DevelopmentDataSeeder.DemoLearnerEmail, password = "Password123!" });
        login.EnsureSuccessStatusCode();
        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/hire-requests");
        var id = list.GetProperty("items")[0].GetProperty("id").GetGuid();
        var detail = await client.GetFromJsonAsync<JsonElement>($"/api/v1/hire-requests/{id}");
        Assert.Equal("PAID", detail.GetProperty("paymentStatus").GetString());
        var sessions = detail.GetProperty("sessions").EnumerateArray().ToList();
        Assert.InRange(sessions.Count, 5, 7);
        Assert.Equal(1, detail.GetProperty("paidSessions").GetInt32());
        Assert.True(detail.GetProperty("unpaidLessons").GetInt32() > 0);
        Assert.Contains(sessions, s => s.GetProperty("status").GetString() == "CONFIRMED");
        Assert.Single(sessions, s => s.GetProperty("status").GetString() == "ATTENDED");
        Assert.Contains(sessions, s => s.GetProperty("canConfirm").GetBoolean());

        // The tutor never saved matching settings, so the post must reach them through their profile.
        using var posted = await Demands.PublicTutorDemandMatchApiTests.PostWithCsrfAsync(client, "/api/v1/public/tutor-demands/match",
            new { queryText = "Cần tìm gia sư dạy Toán lớp 9 tại Quận Hai Bà Trưng Hà Nội, học phí 400k/buổi tuần 2 buổi" });
        posted.EnsureSuccessStatusCode();

        using var tutor = factory.CreateApiClient();
        using var tutorLogin = await Demands.PublicTutorDemandMatchApiTests.PostWithCsrfAsync(tutor, "/api/v1/auth/login",
            new { email = "tutor.hn.hust@tutormatch.vn", password = "Password123!" });
        tutorLogin.EnsureSuccessStatusCode();
        var overview = await tutor.GetFromJsonAsync<JsonElement>("/api/v1/tutor/overview");
        Assert.Equal(1, overview.GetProperty("activeLearners").GetInt32());
        Assert.Equal(1, overview.GetProperty("sessionsToComplete").GetInt32());
        Assert.Equal(1, overview.GetProperty("newOpportunities").GetInt32());
    }

    [Fact]
    public async Task MigrationDraftedDemoProfilesAreRepairedWithPartialLinksAndSeedRemainsIdempotent()
    {
        await using var factory = await fixture.CreateFactoryAsync();
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var seed = scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            await seed.SeedAsync();
            var subjectCount = await db.TutorSubjects.CountAsync();
            var levelCount = await db.Set<TutorSubjectLevel>().CountAsync();
            await db.Set<TutorSubjectLevel>().ExecuteDeleteAsync();
            var mathId = await db.Subjects.Where(s => s.Name == "Toán học").Select(s => s.Id).SingleAsync();
            await db.TutorSubjects.Where(s => s.SubjectId != mathId).ExecuteDeleteAsync();
            // The migration uses SQL and preserves UpdatedAt, unlike normal profile edits.
            await db.TutorProfiles.ExecuteUpdateAsync(setters => setters
                .SetProperty(p => p.Status, TutorProfileStatus.DRAFT)
                .SetProperty(p => p.ApprovedAt, (DateTimeOffset?)null));
            db.ChangeTracker.Clear();
            foreach (var profile in await db.TutorProfiles.ToListAsync())
            {
                db.AuditEvents.Add(new TutorMatching.Infrastructure.Auditing.AuditEvent
                {
                    Id = Guid.NewGuid(), Action = "DiscoveryMigrationDrafted", EntityType = "TutorProfile",
                    EntityId = profile.Id.ToString(), CreatedAt = DateTimeOffset.UtcNow
                });
            }
            await db.SaveChangesAsync();
            await seed.SeedAsync();
            await seed.SeedAsync();
            db.ChangeTracker.Clear();
            Assert.Equal(16, await db.TutorProfiles.CountAsync(p => p.Status == TutorProfileStatus.APPROVED && p.ApprovedAt != null));
            Assert.Equal(subjectCount, await db.TutorSubjects.CountAsync());
            Assert.Equal(levelCount, await db.Set<TutorSubjectLevel>().CountAsync());
        }
        using var client = factory.CreateApiClient();
        var page = await client.GetFromJsonAsync<JsonElement>("/api/v1/tutors");
        Assert.Equal(16, page.GetProperty("totalCount").GetInt32());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task DraftDemoWithoutMigrationEvidenceOrEditedAfterMigrationIsNotApproved(bool editedAfterMigration)
    {
        await using var factory = await fixture.CreateFactoryAsync();
        await using var scope = factory.Services.CreateAsyncScope();
        var seed = scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        await seed.SeedAsync();
        var profile = await db.TutorProfiles.FirstAsync(p=>p.Status==TutorProfileStatus.APPROVED);
        profile.Status = TutorProfileStatus.DRAFT;
        profile.ApprovedAt = null;
        profile.UpdatedAt = DateTimeOffset.UtcNow;
        if (editedAfterMigration)
            db.AuditEvents.Add(new TutorMatching.Infrastructure.Auditing.AuditEvent
            {
                Id = Guid.NewGuid(), Action = "DiscoveryMigrationDrafted", EntityType = "TutorProfile",
                EntityId = profile.Id.ToString(), CreatedAt = profile.UpdatedAt.AddDays(-1)
            });
        await db.SaveChangesAsync();
        await seed.SeedAsync();
        db.ChangeTracker.Clear();
        Assert.Equal(TutorProfileStatus.DRAFT, (await db.TutorProfiles.SingleAsync(p => p.Id == profile.Id)).Status);
    }

    [Fact]
    public async Task LegacyDemoSeedIsRepairedWithoutResettingApprovalOrInactiveCatalogs()
    {
        await using var factory=await fixture.CreateFactoryAsync();
        await using(var scope=factory.Services.CreateAsyncScope()) {
            var seed=scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>();await seed.SeedAsync();
            var db=scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            await db.Set<TutorSubjectLevel>().ExecuteDeleteAsync();await db.TutorSubjects.ExecuteDeleteAsync();
            db.ChangeTracker.Clear();
            var subject=await db.Subjects.FirstAsync();subject.IsActive=false;await db.SaveChangesAsync();
            await seed.SeedAsync();
            Assert.Equal(20,await db.TutorProfiles.CountAsync());Assert.Equal(16,await db.TutorProfiles.CountAsync(p=>p.Status==TutorProfileStatus.APPROVED));
            Assert.False((await db.Subjects.SingleAsync(s=>s.Id==subject.Id)).IsActive);
            Assert.Equal(20,await db.TutorSubjects.Select(s=>s.TutorProfileId).Distinct().CountAsync());
        }
    }
}
