using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TutorMatching.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RemoveGeneratedLessons : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Until ADR-018 lessons were generated from the agreed schedule. Those nobody taught go away, since the
            // tutor now creates each lesson; taught and attended ones are history and stay.
            migrationBuilder.Sql("DELETE FROM hire_sessions WHERE status_code = 'SCHEDULED';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // The removed lessons were only a copy of the schedule; there is nothing to restore.
        }
    }
}
