using System.Globalization;
using Microsoft.EntityFrameworkCore;
using TutorMatching.Application.Abstractions;
using TutorMatching.Application.Tutors;
using TutorMatching.Domain.Hiring;
using TutorMatching.Infrastructure.Hiring;
using TutorMatching.Infrastructure.Persistence;

namespace TutorMatching.Infrastructure.Tutors;

public sealed class TutorWorkspaceService(ApplicationDbContext db, IClock clock) : ITutorWorkspaceService
{
    public async Task<TutorOverviewDto> OverviewAsync(Guid userId, CancellationToken cancellationToken)
    {
        var now = clock.UtcNow;
        var local = HireSession.VietnamNow(now);
        var today = DateOnly.FromDateTime(local);
        var time = TimeOnly.FromDateTime(local);

        var profile = await db.TutorProfiles.AsNoTracking().SingleOrDefaultAsync(p => p.UserId == userId, cancellationToken);
        if (profile is null) return new TutorOverviewDto(0, 0, 0, 0, 0, false, []);

        var requests = db.HireRequests.AsNoTracking().Where(r => r.TutorProfileId == profile.Id);
        var accepted = requests.Where(r => r.StatusCode == TutorBusySchedule.AcceptedStatus);
        var todaySessions = await (
            from r in accepted
            from s in r.Sessions
            join u in db.Users on r.RequesterUserId equals u.Id
            where s.Date == today
            orderby s.StartTime
            select new { Session = s, u.FullName, Subject = r.Subject!.Name, r.TeachingModeCode }).ToListAsync(cancellationToken);

        return new TutorOverviewDto(
            ActiveLearners: await accepted.Select(r => r.RequesterUserId).Distinct().CountAsync(cancellationToken),
            // Waiting for this tutor: a new request, or a counter-offer whose latest proposal came from the learner.
            PendingRequests: await requests.CountAsync(r => r.StatusCode == "PENDING" || (r.StatusCode == "NEGOTIATING" &&
                r.Negotiations.OrderByDescending(n => n.Sequence).First().SenderUserId != userId), cancellationToken),
            NewOpportunities: await db.PostMatchNotifications.CountAsync(n => n.TutorProfileId == profile.Id &&
                n.ExtractedDemandDetail!.DemandPost!.ExpiresAt > now &&
                n.ExtractedDemandDetail.DemandPost.RequesterUserId != null &&
                !db.DemandApplications.Any(a => a.TutorProfileId == profile.Id &&
                    a.DemandPostId == n.ExtractedDemandDetail.DemandPostId), cancellationToken),
            PaymentsToConfirm: await requests.CountAsync(r => r.PaymentStatusCode == "AWAITING_CONFIRMATION", cancellationToken),
            SessionsToMark: await accepted.Where(r => r.IsLegacy || r.CourseId == null || r.Payments.Any(p => p.StatusCode == "PAID")).SelectMany(r => r.Sessions)
                .CountAsync(s => s.StatusCode == "SCHEDULED" && (s.Date < today || (s.Date == today && s.EndTime <= time)), cancellationToken),
            HasBankAccount: profile.BankAccount is not null,
            TodaySessions: todaySessions.Select(x => new TodaySessionDto(x.Session.Id, x.Session.HireRequestId, x.FullName, x.Subject,
                x.TeachingModeCode, x.Session.StartTime.ToString("HH:mm", CultureInfo.InvariantCulture),
                x.Session.EndTime.ToString("HH:mm", CultureInfo.InvariantCulture),
                x.Session.IsSettled(now) ? "CONFIRMED" : x.Session.StatusCode)).ToList());
    }

    public async Task<TutorBankAccountDto?> BankAccountAsync(Guid userId, CancellationToken cancellationToken)
    {
        var profile = await db.TutorProfiles.AsNoTracking().SingleOrDefaultAsync(p => p.UserId == userId, cancellationToken);
        return profile?.BankAccount is { } account
            ? new TutorBankAccountDto(account.BankCode, account.AccountNumber, account.AccountName) : null;
    }

    public async Task<bool> SaveBankAccountAsync(Guid userId, TutorBankAccountDto account, CancellationToken cancellationToken)
    {
        var profile = await db.TutorProfiles.SingleOrDefaultAsync(p => p.UserId == userId, cancellationToken);
        if (profile is null) return false;
        (profile.BankCode, profile.BankAccountNumber, profile.BankAccountName) =
            (account.BankCode, account.AccountNumber, account.AccountName);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
