using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TutorMatching.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class LearnerConfirmsLessonFirst : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_hire_session_status",
                table: "hire_sessions");

            // TAUGHT was the tutor's claim, accepted after three days without an answer. Accepted ones are complete;
            // the others go back to the learner, who now confirms first.
            migrationBuilder.Sql("""
                UPDATE hire_sessions SET status_code = 'CONFIRMED', confirmed_at = taught_at + interval '3 days'
                WHERE status_code = 'TAUGHT' AND taught_at <= now() - interval '3 days';
                UPDATE hire_sessions SET status_code = 'SCHEDULED', taught_at = NULL WHERE status_code = 'TAUGHT';
                """);

            migrationBuilder.RenameColumn(
                name: "taught_at",
                table: "hire_sessions",
                newName: "attended_at");

            migrationBuilder.AddCheckConstraint(
                name: "ck_hire_session_status",
                table: "hire_sessions",
                sql: "status_code IN ('SCHEDULED','ATTENDED','CONFIRMED') AND (status_code = 'SCHEDULED') = (attended_at IS NULL)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_hire_session_status",
                table: "hire_sessions");

            migrationBuilder.Sql("UPDATE hire_sessions SET status_code = 'SCHEDULED', attended_at = NULL WHERE status_code = 'ATTENDED';");

            migrationBuilder.RenameColumn(
                name: "attended_at",
                table: "hire_sessions",
                newName: "taught_at");

            migrationBuilder.AddCheckConstraint(
                name: "ck_hire_session_status",
                table: "hire_sessions",
                sql: "status_code IN ('SCHEDULED','TAUGHT','CONFIRMED') AND (status_code = 'SCHEDULED') = (taught_at IS NULL)");
        }
    }
}
