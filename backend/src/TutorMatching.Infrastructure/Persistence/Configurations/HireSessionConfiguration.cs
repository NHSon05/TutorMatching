using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TutorMatching.Domain.Hiring;

namespace TutorMatching.Infrastructure.Persistence.Configurations;

public sealed class HireSessionConfiguration : IEntityTypeConfiguration<HireSession>
{
    public void Configure(EntityTypeBuilder<HireSession> builder)
    {
        builder.ToTable("HireSessions", t =>
        {
            t.HasCheckConstraint("ck_hire_session_values", "sequence > 0 AND start_time < end_time");
            t.HasCheckConstraint("ck_hire_session_status",
                "status_code IN ('SCHEDULED','ATTENDED','CONFIRMED') AND (status_code = 'SCHEDULED') = (attended_at IS NULL)");
        });
        builder.HasKey(x => x.Id);
        // Lessons are added through HireRequest.Sessions; without this EF would treat the preset id as an existing row.
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.Property(x => x.StatusCode).HasMaxLength(16).HasDefaultValue("SCHEDULED").IsRequired();
        builder.HasIndex(x => new { x.HireRequestId, x.Sequence }).IsUnique();
        builder.HasIndex(x => x.Date);
    }
}
