using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations
{
    /// <inheritdoc />
    public partial class HardenMisconceptionPhaseOne : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Refuse inconsistent historical identities; never repair learning history silently.
            migrationBuilder.Sql("""
                IF EXISTS (SELECT 1 FROM MisconceptionEvidence e
                    LEFT JOIN UserMisconceptions m ON m.Id=e.UserMisconceptionId
                    LEFT JOIN LearningEvents l ON l.Id=e.LearningEventId
                    LEFT JOIN MisconceptionCycles c ON c.Id=e.MisconceptionCycleId
                    WHERE m.Id IS NULL OR l.Id IS NULL OR c.Id IS NULL OR c.UserMisconceptionId<>m.Id
                        OR m.UserId<>l.UserId OR e.QuestionId<>l.QuestionId)
                    THROW 51000, 'Diagnosis evidence identity mismatch. Inspect the baseline before migrating.', 1;
                IF EXISTS (SELECT 1 FROM MisconceptionStateTransitions t
                    LEFT JOIN UserMisconceptions m ON m.Id=t.UserMisconceptionId
                    LEFT JOIN LearningEvents l ON l.Id=t.LearningEventId
                    LEFT JOIN MisconceptionCycles c ON c.Id=t.MisconceptionCycleId
                    WHERE m.Id IS NULL OR l.Id IS NULL OR c.Id IS NULL OR c.UserMisconceptionId<>m.Id OR m.UserId<>l.UserId)
                    THROW 51000, 'Diagnosis transition identity mismatch. Inspect the baseline before migrating.', 1;
                IF (SELECT COUNT(*) FROM sys.foreign_keys WHERE name IN
                    ('FK_MisconceptionEvidence_MisconceptionCycles_MisconceptionCycleId_UserMisconceptionId',
                     'FK_MisconceptionStateTransitions_MisconceptionCycles_MisconceptionCycleId_UserMisconceptionId')
                    AND is_disabled=0 AND is_not_trusted=0)<>2
                    THROW 51000, 'Diagnosis cycle foreign keys are absent, disabled or untrusted. Inspect the baseline.', 1;
                IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('MisconceptionCycles')
                    AND name='IX_MisconceptionCycles_UserMisconceptionId' AND is_unique=1 AND has_filter=1 AND is_disabled=0
                    AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(filter_definition,' ',''),'(',''),')',''),'[',''),']','')='EndedAtISNULL')
                    THROW 51000, 'Diagnosis open-cycle unique index is absent or incompatible. Inspect the baseline.', 1;
                """);
            migrationBuilder.DropForeignKey(
                name: "FK_MisconceptionEvidence_LearningEvents_LearningEventId",
                table: "MisconceptionEvidence");

            migrationBuilder.DropForeignKey(
                name: "FK_MisconceptionEvidence_UserMisconceptions_UserMisconceptionId",
                table: "MisconceptionEvidence");

            migrationBuilder.DropForeignKey(
                name: "FK_MisconceptionStateTransitions_LearningEvents_LearningEventId",
                table: "MisconceptionStateTransitions");

            migrationBuilder.DropForeignKey(
                name: "FK_MisconceptionStateTransitions_UserMisconceptions_UserMisconceptionId",
                table: "MisconceptionStateTransitions");

            migrationBuilder.DropIndex(
                name: "IX_MisconceptionStateTransitions_LearningEventId",
                table: "MisconceptionStateTransitions");

            migrationBuilder.DropIndex(
                name: "IX_MisconceptionEvidence_UserMisconceptionId",
                table: "MisconceptionEvidence");

            migrationBuilder.AddColumn<DateTime>(
                name: "LastEvidenceAnsweredAt",
                table: "UserMisconceptions",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "LastEvidenceLearningEventId",
                table: "UserMisconceptions",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "UserId",
                table: "MisconceptionStateTransitions",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "UserId",
                table: "MisconceptionEvidence",
                type: "int",
                nullable: true);

            // Derive identity bridges and the evidence watermark from existing source
            // rows. This is schema migration, not diagnosis/backfill of old learning events.
            migrationBuilder.Sql("""
                UPDATE e SET UserId=m.UserId FROM MisconceptionEvidence e
                    JOIN UserMisconceptions m ON m.Id=e.UserMisconceptionId;
                UPDATE t SET UserId=m.UserId FROM MisconceptionStateTransitions t
                    JOIN UserMisconceptions m ON m.Id=t.UserMisconceptionId;
                UPDATE m SET LastEvidenceAnsweredAt=x.AnsweredAt, LastEvidenceLearningEventId=x.Id
                FROM UserMisconceptions m CROSS APPLY (
                    SELECT TOP (1) l.Id,l.AnsweredAt FROM MisconceptionEvidence e
                    JOIN LearningEvents l ON l.Id=e.LearningEventId
                    WHERE e.UserMisconceptionId=m.Id ORDER BY l.AnsweredAt DESC,l.Id DESC
                ) x;
                """);

            migrationBuilder.AlterColumn<int>(name: "UserId", table: "MisconceptionEvidence",
                type: "int", nullable: false, oldClrType: typeof(int), oldType: "int", oldNullable: true);
            migrationBuilder.AlterColumn<int>(name: "UserId", table: "MisconceptionStateTransitions",
                type: "int", nullable: false, oldClrType: typeof(int), oldType: "int", oldNullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DiagnosisResult",
                table: "LearningEvents",
                type: "nvarchar(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddUniqueConstraint(
                name: "AK_UserMisconceptions_Id_UserId",
                table: "UserMisconceptions",
                columns: new[] { "Id", "UserId" });

            migrationBuilder.AddUniqueConstraint(
                name: "AK_LearningEvents_Id_UserId",
                table: "LearningEvents",
                columns: new[] { "Id", "UserId" });

            migrationBuilder.AddUniqueConstraint(
                name: "AK_LearningEvents_Id_UserId_QuestionId",
                table: "LearningEvents",
                columns: new[] { "Id", "UserId", "QuestionId" });

            migrationBuilder.CreateIndex(
                name: "IX_UserMisconceptions_LastEvidenceLearningEventId_UserId",
                table: "UserMisconceptions",
                columns: new[] { "LastEvidenceLearningEventId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_UserMisconceptions_UserId_UpdatedAt_Id",
                table: "UserMisconceptions",
                columns: new[] { "UserId", "UpdatedAt", "Id" });

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionStateTransitions_LearningEventId_UserId",
                table: "MisconceptionStateTransitions",
                columns: new[] { "LearningEventId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionStateTransitions_UserMisconceptionId_UserId",
                table: "MisconceptionStateTransitions",
                columns: new[] { "UserMisconceptionId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionEvidence_LearningEventId_UserId_QuestionId",
                table: "MisconceptionEvidence",
                columns: new[] { "LearningEventId", "UserId", "QuestionId" });

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionEvidence_UserMisconceptionId_UserId",
                table: "MisconceptionEvidence",
                columns: new[] { "UserMisconceptionId", "UserId" });

            migrationBuilder.AddForeignKey(
                name: "FK_MisconceptionEvidence_LearningEvents_LearningEventId_UserId_QuestionId",
                table: "MisconceptionEvidence",
                columns: new[] { "LearningEventId", "UserId", "QuestionId" },
                principalTable: "LearningEvents",
                principalColumns: new[] { "Id", "UserId", "QuestionId" },
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_MisconceptionEvidence_UserMisconceptions_UserMisconceptionId_UserId",
                table: "MisconceptionEvidence",
                columns: new[] { "UserMisconceptionId", "UserId" },
                principalTable: "UserMisconceptions",
                principalColumns: new[] { "Id", "UserId" },
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_MisconceptionStateTransitions_LearningEvents_LearningEventId_UserId",
                table: "MisconceptionStateTransitions",
                columns: new[] { "LearningEventId", "UserId" },
                principalTable: "LearningEvents",
                principalColumns: new[] { "Id", "UserId" },
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_MisconceptionStateTransitions_UserMisconceptions_UserMisconceptionId_UserId",
                table: "MisconceptionStateTransitions",
                columns: new[] { "UserMisconceptionId", "UserId" },
                principalTable: "UserMisconceptions",
                principalColumns: new[] { "Id", "UserId" },
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_UserMisconceptions_LearningEvents_LastEvidenceLearningEventId_UserId",
                table: "UserMisconceptions",
                columns: new[] { "LastEvidenceLearningEventId", "UserId" },
                principalTable: "LearningEvents",
                principalColumns: new[] { "Id", "UserId" },
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MisconceptionEvidence_LearningEvents_LearningEventId_UserId_QuestionId",
                table: "MisconceptionEvidence");

            migrationBuilder.DropForeignKey(
                name: "FK_MisconceptionEvidence_UserMisconceptions_UserMisconceptionId_UserId",
                table: "MisconceptionEvidence");

            migrationBuilder.DropForeignKey(
                name: "FK_MisconceptionStateTransitions_LearningEvents_LearningEventId_UserId",
                table: "MisconceptionStateTransitions");

            migrationBuilder.DropForeignKey(
                name: "FK_MisconceptionStateTransitions_UserMisconceptions_UserMisconceptionId_UserId",
                table: "MisconceptionStateTransitions");

            migrationBuilder.DropForeignKey(
                name: "FK_UserMisconceptions_LearningEvents_LastEvidenceLearningEventId_UserId",
                table: "UserMisconceptions");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_UserMisconceptions_Id_UserId",
                table: "UserMisconceptions");

            migrationBuilder.DropIndex(
                name: "IX_UserMisconceptions_LastEvidenceLearningEventId_UserId",
                table: "UserMisconceptions");

            migrationBuilder.DropIndex(
                name: "IX_UserMisconceptions_UserId_UpdatedAt_Id",
                table: "UserMisconceptions");

            migrationBuilder.DropIndex(
                name: "IX_MisconceptionStateTransitions_LearningEventId_UserId",
                table: "MisconceptionStateTransitions");

            migrationBuilder.DropIndex(
                name: "IX_MisconceptionStateTransitions_UserMisconceptionId_UserId",
                table: "MisconceptionStateTransitions");

            migrationBuilder.DropIndex(
                name: "IX_MisconceptionEvidence_LearningEventId_UserId_QuestionId",
                table: "MisconceptionEvidence");

            migrationBuilder.DropIndex(
                name: "IX_MisconceptionEvidence_UserMisconceptionId_UserId",
                table: "MisconceptionEvidence");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_LearningEvents_Id_UserId",
                table: "LearningEvents");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_LearningEvents_Id_UserId_QuestionId",
                table: "LearningEvents");

            migrationBuilder.DropColumn(
                name: "LastEvidenceAnsweredAt",
                table: "UserMisconceptions");

            migrationBuilder.DropColumn(
                name: "LastEvidenceLearningEventId",
                table: "UserMisconceptions");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "MisconceptionStateTransitions");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "MisconceptionEvidence");

            migrationBuilder.DropColumn(
                name: "DiagnosisResult",
                table: "LearningEvents");

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionStateTransitions_LearningEventId",
                table: "MisconceptionStateTransitions",
                column: "LearningEventId");

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionEvidence_UserMisconceptionId",
                table: "MisconceptionEvidence",
                column: "UserMisconceptionId");

            migrationBuilder.AddForeignKey(
                name: "FK_MisconceptionEvidence_LearningEvents_LearningEventId",
                table: "MisconceptionEvidence",
                column: "LearningEventId",
                principalTable: "LearningEvents",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_MisconceptionEvidence_UserMisconceptions_UserMisconceptionId",
                table: "MisconceptionEvidence",
                column: "UserMisconceptionId",
                principalTable: "UserMisconceptions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_MisconceptionStateTransitions_LearningEvents_LearningEventId",
                table: "MisconceptionStateTransitions",
                column: "LearningEventId",
                principalTable: "LearningEvents",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_MisconceptionStateTransitions_UserMisconceptions_UserMisconceptionId",
                table: "MisconceptionStateTransitions",
                column: "UserMisconceptionId",
                principalTable: "UserMisconceptions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
