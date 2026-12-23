using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Npgsql;
using TutorMatching.Application.Abstractions;
using TutorMatching.Application.Notifications;
using TutorMatching.Application.Tutors;
using TutorMatching.Domain.Content;
using TutorMatching.Domain.Notifications;
using TutorMatching.Domain.Tutors;
using TutorMatching.Infrastructure.Persistence;

namespace TutorMatching.Infrastructure.Tutors;

public sealed class DemandApplicationService(ApplicationDbContext db, IClock clock, IEventPublisher events,
    ILogger<DemandApplicationService> logger) : IDemandApplicationService
{
    public async Task<ApplyToDemandOutcome> ApplyAsync(Guid tutorUserId, Guid demandPostId, string? message, CancellationToken cancellationToken)
    {
        var now = clock.UtcNow;
        var match = await (
            from n in db.PostMatchNotifications.AsNoTracking()
            let post = n.ExtractedDemandDetail!.DemandPost!
            where post.Id == demandPostId && post.ExpiresAt > now && post.RequesterUserId != null &&
                  n.TutorProfile!.UserId == tutorUserId && n.TutorProfile.Status == TutorProfileStatus.APPROVED
            select new { n.TutorProfileId, LearnerId = post.RequesterUserId!.Value }).FirstOrDefaultAsync(cancellationToken);
        if (match is null) return ApplyToDemandOutcome.NotFound;

        db.DemandApplications.Add(new DemandApplication
        {
            Id = Guid.NewGuid(), DemandPostId = demandPostId, TutorProfileId = match.TutorProfileId,
            Message = string.IsNullOrWhiteSpace(message) ? null : message.Trim(), CreatedAt = now,
        });
        db.Notifications.Add(new Notification
        {
            Id = Guid.NewGuid(), UserId = match.LearnerId, TutorProfileId = match.TutorProfileId,
            TypeCode = NotificationTypes.DemandApplicationReceived,
            Title = "Một gia sư vừa ứng tuyển vào nhu cầu tìm gia sư của bạn.", CreatedAt = now,
        });
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "uq_demand_applications_post_tutor" })
        {
            return ApplyToDemandOutcome.AlreadyApplied;
        }

        // The application is stored; a failed push only delays the badge until the next refresh.
        try { await events.PublishNotificationsChangedAsync(match.LearnerId, CancellationToken.None); }
        catch (Exception ex) { logger.LogWarning(ex, "Failed to publish NotificationsChanged hint after demand application"); }
        return ApplyToDemandOutcome.Applied;
    }

    public async Task<MyDemandPostPage> MineAsync(Guid learnerUserId, CancellationToken cancellationToken)
    {
        var now = clock.UtcNow;
        // shortcut: newest 50 posts only, add paging when learners keep more (posts expire after 30 days).
        var posts = await db.DemandPosts.AsNoTracking().Where(p => p.RequesterUserId == learnerUserId)
            .OrderByDescending(p => p.CreatedAt).Take(50)
            .Select(p => new { p.Id, p.RawContent, p.ExtractedDetail!.SubjectNameRaw, p.ExtractedDetail.GradeLevel, p.CreatedAt, p.ExpiresAt })
            .ToListAsync(cancellationToken);
        var postIds = posts.Select(p => p.Id).ToList();
        // Tutors who are no longer public cannot be hired, so they are not offered as applicants.
        var applicants = (await (
            from a in db.DemandApplications.AsNoTracking()
            join p in db.PublicTutorProfiles() on a.TutorProfileId equals p.Id
            join u in db.Users on p.UserId equals u.Id
            where postIds.Contains(a.DemandPostId)
            orderby a.CreatedAt
            select new
            {
                a.DemandPostId,
                Applicant = new DemandApplicantDto(p.Id, u.FullName, p.AvatarUrl ?? u.AvatarUrl, p.SessionRateVnd,
                    p.AverageRating, p.ReviewCount, a.Message, a.CreatedAt),
            }).ToListAsync(cancellationToken)).ToLookup(a => a.DemandPostId, a => a.Applicant);

        return new MyDemandPostPage(posts.Select(p => new MyDemandPostDto(p.Id, p.RawContent, p.SubjectNameRaw, p.GradeLevel,
            p.CreatedAt, p.ExpiresAt, p.ExpiresAt <= now, applicants[p.Id].ToList())).ToList());
    }
}
