using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations
{
    /// <inheritdoc />
    public partial class AddMisconceptionDiagnosis : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "DiagnosisProcessedAt",
                table: "LearningEvents",
                type: "datetime2",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "UserMisconceptions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    ConceptId = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    FirstDetectedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    LastDetectedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ResolvedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserMisconceptions", x => x.Id);
                    table.CheckConstraint("CK_UserMisconceptions_Status", "[Status] IN ('PENDING','ACTIVE','VERIFYING','RESOLVED')");
                    table.ForeignKey(
                        name: "FK_UserMisconceptions_Concepts_ConceptId",
                        column: x => x.ConceptId,
                        principalTable: "Concepts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_UserMisconceptions_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "MisconceptionCycles",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserMisconceptionId = table.Column<int>(type: "int", nullable: false),
                    CycleNumber = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    StatusAtStart = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    StartedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    EndedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    EndReason = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MisconceptionCycles", x => x.Id);
                    table.UniqueConstraint("AK_MisconceptionCycles_Id_UserMisconceptionId", x => new { x.Id, x.UserMisconceptionId });
                    table.CheckConstraint("CK_MisconceptionCycles_Number", "[CycleNumber] > 0");
                    table.CheckConstraint("CK_MisconceptionCycles_Status", "([EndedAt] IS NULL AND [Status] IN ('PENDING','ACTIVE','VERIFYING','REOPEN_PENDING')) OR ([EndedAt] IS NOT NULL AND [Status] IN ('RESOLVED','FAILED'))");
                    table.ForeignKey(
                        name: "FK_MisconceptionCycles_UserMisconceptions_UserMisconceptionId",
                        column: x => x.UserMisconceptionId,
                        principalTable: "UserMisconceptions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "MisconceptionEvidence",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserMisconceptionId = table.Column<int>(type: "int", nullable: false),
                    MisconceptionCycleId = table.Column<int>(type: "int", nullable: false),
                    QuestionId = table.Column<int>(type: "int", nullable: false),
                    LearningEventId = table.Column<int>(type: "int", nullable: false),
                    Type = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    DetectedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    MappingIdSnapshot = table.Column<int>(type: "int", nullable: false),
                    MappingSourceSnapshot = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    MappingConfidenceSnapshot = table.Column<int>(type: "int", nullable: true),
                    MappingCreatedAtSnapshot = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ConceptNameSnapshot = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    QuestionTextSnapshot = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    QuestionApprovedSnapshot = table.Column<bool>(type: "bit", nullable: false),
                    OutcomeSnapshot = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MisconceptionEvidence", x => x.Id);
                    table.CheckConstraint("CK_MisconceptionEvidence_Type", "[Type] IN ('SUPPORTING','RECOVERY')");
                    table.ForeignKey(
                        name: "FK_MisconceptionEvidence_LearningEvents_LearningEventId",
                        column: x => x.LearningEventId,
                        principalTable: "LearningEvents",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_MisconceptionEvidence_MisconceptionCycles_MisconceptionCycleId_UserMisconceptionId",
                        columns: x => new { x.MisconceptionCycleId, x.UserMisconceptionId },
                        principalTable: "MisconceptionCycles",
                        principalColumns: new[] { "Id", "UserMisconceptionId" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_MisconceptionEvidence_Questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "Questions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_MisconceptionEvidence_UserMisconceptions_UserMisconceptionId",
                        column: x => x.UserMisconceptionId,
                        principalTable: "UserMisconceptions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "MisconceptionStateTransitions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserMisconceptionId = table.Column<int>(type: "int", nullable: false),
                    MisconceptionCycleId = table.Column<int>(type: "int", nullable: false),
                    FromState = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    ToState = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    LearningEventId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MisconceptionStateTransitions", x => x.Id);
                    table.CheckConstraint("CK_MisconceptionStateTransitions_Change", "[FromState] <> [ToState]");
                    table.ForeignKey(
                        name: "FK_MisconceptionStateTransitions_LearningEvents_LearningEventId",
                        column: x => x.LearningEventId,
                        principalTable: "LearningEvents",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_MisconceptionStateTransitions_MisconceptionCycles_MisconceptionCycleId_UserMisconceptionId",
                        columns: x => new { x.MisconceptionCycleId, x.UserMisconceptionId },
                        principalTable: "MisconceptionCycles",
                        principalColumns: new[] { "Id", "UserMisconceptionId" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_MisconceptionStateTransitions_UserMisconceptions_UserMisconceptionId",
                        column: x => x.UserMisconceptionId,
                        principalTable: "UserMisconceptions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_UserReviewStates_QuestionId",
                table: "UserReviewStates",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionCycles_UserMisconceptionId",
                table: "MisconceptionCycles",
                column: "UserMisconceptionId",
                unique: true,
                filter: "[EndedAt] IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionCycles_UserMisconceptionId_CycleNumber",
                table: "MisconceptionCycles",
                columns: new[] { "UserMisconceptionId", "CycleNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionEvidence_LearningEventId_UserMisconceptionId",
                table: "MisconceptionEvidence",
                columns: new[] { "LearningEventId", "UserMisconceptionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionEvidence_MisconceptionCycleId_Type_QuestionId",
                table: "MisconceptionEvidence",
                columns: new[] { "MisconceptionCycleId", "Type", "QuestionId" });

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionEvidence_MisconceptionCycleId_UserMisconceptionId",
                table: "MisconceptionEvidence",
                columns: new[] { "MisconceptionCycleId", "UserMisconceptionId" });

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionEvidence_QuestionId",
                table: "MisconceptionEvidence",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionEvidence_UserMisconceptionId",
                table: "MisconceptionEvidence",
                column: "UserMisconceptionId");

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionStateTransitions_LearningEventId",
                table: "MisconceptionStateTransitions",
                column: "LearningEventId");

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionStateTransitions_MisconceptionCycleId_UserMisconceptionId",
                table: "MisconceptionStateTransitions",
                columns: new[] { "MisconceptionCycleId", "UserMisconceptionId" });

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionStateTransitions_UserMisconceptionId_CreatedAt",
                table: "MisconceptionStateTransitions",
                columns: new[] { "UserMisconceptionId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionStateTransitions_UserMisconceptionId_LearningEventId_ToState",
                table: "MisconceptionStateTransitions",
                columns: new[] { "UserMisconceptionId", "LearningEventId", "ToState" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserMisconceptions_ConceptId_Status",
                table: "UserMisconceptions",
                columns: new[] { "ConceptId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_UserMisconceptions_UserId_ConceptId",
                table: "UserMisconceptions",
                columns: new[] { "UserId", "ConceptId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserMisconceptions_UserId_Status",
                table: "UserMisconceptions",
                columns: new[] { "UserId", "Status" });

            migrationBuilder.AddForeignKey(
                name: "FK_UserReviewStates_Questions_QuestionId",
                table: "UserReviewStates",
                column: "QuestionId",
                principalTable: "Questions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            // Complete pre-existing SRS model relationships omitted by its baseline migrations.
            migrationBuilder.AddForeignKey(
                name: "FK_SrsIdempotencyRecords_Users_UserId",
                table: "SrsIdempotencyRecords",
                column: "UserId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_SrsIdempotencyRecords_Users_UserId",
                table: "SrsIdempotencyRecords");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReviewStates_Questions_QuestionId",
                table: "UserReviewStates");

            migrationBuilder.DropTable(
                name: "MisconceptionEvidence");

            migrationBuilder.DropTable(
                name: "MisconceptionStateTransitions");

            migrationBuilder.DropTable(
                name: "MisconceptionCycles");

            migrationBuilder.DropTable(
                name: "UserMisconceptions");

            migrationBuilder.DropIndex(
                name: "IX_UserReviewStates_QuestionId",
                table: "UserReviewStates");

            migrationBuilder.DropColumn(
                name: "DiagnosisProcessedAt",
                table: "LearningEvents");
        }
    }
}
