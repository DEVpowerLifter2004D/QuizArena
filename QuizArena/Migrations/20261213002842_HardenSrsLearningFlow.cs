using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations
{
    /// <inheritdoc />
    public partial class HardenSrsLearningFlow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF EXISTS(SELECT 1 FROM UserReviewStates s LEFT JOIN Users u ON u.Id=s.UserId WHERE u.Id IS NULL)
                    THROW 51000, 'SRS review state has an orphan user. Inspect and reconcile the baseline before migrating.', 1;
                IF EXISTS(SELECT 1 FROM UserReviewStates WHERE NOT (
                    RepetitionCount BETWEEN 0 AND 2147483646 AND LapseCount BETWEEN 0 AND 2147483646 AND
                    IntervalDays BETWEEN 0 AND 3652058 AND EaseFactor BETWEEN 1.30 AND 99.99 AND (RepetitionCount=0 OR IntervalDays>0)))
                    THROW 51000, 'SRS scheduling state is outside the supported range. Inspect the baseline; no data was repaired.', 1;
                """);
            migrationBuilder.AddColumn<int>(
                name: "HashVersion",
                table: "SrsIdempotencyRecords",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "SrsProcessedAt",
                table: "LearningEvents",
                type: "datetime2",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "UserLearningProgress",
                columns: table => new
                {
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Version = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserLearningProgress", x => x.UserId);
                    table.ForeignKey(
                        name: "FK_UserLearningProgress_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddForeignKey(
                name: "FK_UserReviewStates_Users_UserId",
                table: "UserReviewStates",
                column: "UserId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
            migrationBuilder.AddCheckConstraint(
                name: "CK_UserReviewStates_Scheduling", table: "UserReviewStates",
                sql: "[RepetitionCount] BETWEEN 0 AND 2147483646 AND [LapseCount] BETWEEN 0 AND 2147483646 AND [IntervalDays] BETWEEN 0 AND 3652058 AND [EaseFactor] BETWEEN 1.30 AND 99.99 AND ([RepetitionCount]=0 OR [IntervalDays]>0)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(name: "CK_UserReviewStates_Scheduling", table: "UserReviewStates");
            migrationBuilder.DropForeignKey(
                name: "FK_UserReviewStates_Users_UserId",
                table: "UserReviewStates");

            migrationBuilder.DropTable(
                name: "UserLearningProgress");

            migrationBuilder.DropColumn(
                name: "HashVersion",
                table: "SrsIdempotencyRecords");

            migrationBuilder.DropColumn(
                name: "SrsProcessedAt",
                table: "LearningEvents");

        }
    }
}
