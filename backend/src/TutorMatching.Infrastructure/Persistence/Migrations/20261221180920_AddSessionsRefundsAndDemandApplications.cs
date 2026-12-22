using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TutorMatching.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSessionsRefundsAndDemandApplications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_hire_request_payment_status",
                table: "hire_requests");

            migrationBuilder.DropCheckConstraint(
                name: "ck_hire_payment_status",
                table: "hire_payments");

            migrationBuilder.AddColumn<string>(
                name: "bank_account_name",
                table: "tutor_profiles",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "bank_account_number",
                table: "tutor_profiles",
                type: "character varying(19)",
                maxLength: 19,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "bank_code",
                table: "tutor_profiles",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "refund_amount_vnd",
                table: "hire_requests",
                type: "integer",
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "provider_code",
                table: "hire_payments",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "VIETQR",
                oldClrType: typeof(string),
                oldType: "character varying(32)",
                oldMaxLength: 32,
                oldDefaultValue: "VIETQR_SANDBOX");

            migrationBuilder.CreateTable(
                name: "demand_applications",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    demand_post_id = table.Column<Guid>(type: "uuid", nullable: false),
                    tutor_profile_id = table.Column<Guid>(type: "uuid", nullable: false),
                    message = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_demand_applications", x => x.id);
                    table.ForeignKey(
                        name: "fk_demand_applications_demand_posts_demand_post_id",
                        column: x => x.demand_post_id,
                        principalTable: "demand_posts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_demand_applications_tutor_profiles_tutor_profile_id",
                        column: x => x.tutor_profile_id,
                        principalTable: "tutor_profiles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "hire_sessions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    hire_request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    sequence = table.Column<int>(type: "integer", nullable: false),
                    date = table.Column<DateOnly>(type: "date", nullable: false),
                    start_time = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    end_time = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    status_code = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false, defaultValue: "SCHEDULED"),
                    taught_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    confirmed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_hire_sessions", x => x.id);
                    table.CheckConstraint("ck_hire_session_status", "status_code IN ('SCHEDULED','TAUGHT','CONFIRMED') AND (status_code = 'SCHEDULED') = (taught_at IS NULL)");
                    table.CheckConstraint("ck_hire_session_values", "sequence > 0 AND start_time < end_time");
                    table.ForeignKey(
                        name: "fk_hire_sessions_hire_requests_hire_request_id",
                        column: x => x.hire_request_id,
                        principalTable: "hire_requests",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_hire_request_payment_status",
                table: "hire_requests",
                sql: "payment_status_code IN ('UNPAID','PENDING','AWAITING_CONFIRMATION','PAID','REFUND_PENDING','REFUNDED')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_hire_payment_status",
                table: "hire_payments",
                sql: "status_code IN ('PENDING','AWAITING_CONFIRMATION','PAID','FAILED','CANCELLED','REFUNDED')");

            migrationBuilder.CreateIndex(
                name: "ix_demand_applications_tutor_profile_id",
                table: "demand_applications",
                column: "tutor_profile_id");

            migrationBuilder.CreateIndex(
                name: "uq_demand_applications_post_tutor",
                table: "demand_applications",
                columns: new[] { "demand_post_id", "tutor_profile_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_hire_sessions_date",
                table: "hire_sessions",
                column: "date");

            migrationBuilder.CreateIndex(
                name: "ix_hire_sessions_hire_request_id_sequence",
                table: "hire_sessions",
                columns: new[] { "hire_request_id", "sequence" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "demand_applications");

            migrationBuilder.DropTable(
                name: "hire_sessions");

            migrationBuilder.DropCheckConstraint(
                name: "ck_hire_request_payment_status",
                table: "hire_requests");

            migrationBuilder.DropCheckConstraint(
                name: "ck_hire_payment_status",
                table: "hire_payments");

            migrationBuilder.DropColumn(
                name: "bank_account_name",
                table: "tutor_profiles");

            migrationBuilder.DropColumn(
                name: "bank_account_number",
                table: "tutor_profiles");

            migrationBuilder.DropColumn(
                name: "bank_code",
                table: "tutor_profiles");

            migrationBuilder.DropColumn(
                name: "refund_amount_vnd",
                table: "hire_requests");

            migrationBuilder.AlterColumn<string>(
                name: "provider_code",
                table: "hire_payments",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "VIETQR_SANDBOX",
                oldClrType: typeof(string),
                oldType: "character varying(32)",
                oldMaxLength: 32,
                oldDefaultValue: "VIETQR");

            migrationBuilder.AddCheckConstraint(
                name: "ck_hire_request_payment_status",
                table: "hire_requests",
                sql: "payment_status_code IN ('UNPAID','PENDING','PAID','REFUNDED')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_hire_payment_status",
                table: "hire_payments",
                sql: "status_code IN ('PENDING','PAID','FAILED','CANCELLED','REFUNDED')");
        }
    }
}
