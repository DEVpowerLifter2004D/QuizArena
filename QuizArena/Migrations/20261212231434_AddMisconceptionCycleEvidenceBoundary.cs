using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations
{
    /// <inheritdoc />
    public partial class AddMisconceptionCycleEvidenceBoundary : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "EvidenceBoundaryEventId",
                table: "MisconceptionCycles",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "EvidenceNotBefore",
                table: "MisconceptionCycles",
                type: "datetime2",
                nullable: true);

            // Reconstruct boundaries only from already-recorded source events. Do not
            // diagnose old events or rewrite cycle timestamps/status/history.
            migrationBuilder.Sql("""
                UPDATE c SET EvidenceNotBefore=x.AnsweredAt,EvidenceBoundaryEventId=x.Id
                FROM MisconceptionCycles c CROSS APPLY (
                    SELECT TOP(1) l.Id,l.AnsweredAt FROM MisconceptionEvidence e
                    JOIN LearningEvents l ON l.Id=e.LearningEventId
                    JOIN MisconceptionCycles s ON s.Id=e.MisconceptionCycleId
                    WHERE s.UserMisconceptionId=c.UserMisconceptionId AND
                        (s.CycleNumber=c.CycleNumber-1 OR (c.StatusAtStart='ACTIVE' AND s.Id=c.Id
                          AND e.Id=(SELECT MIN(first.Id) FROM MisconceptionEvidence first
                              WHERE first.MisconceptionCycleId=c.Id AND first.Type='SUPPORTING')))
                    ORDER BY l.AnsweredAt DESC,l.Id DESC
                ) x WHERE c.CycleNumber>1;
                IF EXISTS(SELECT 1 FROM MisconceptionCycles WHERE CycleNumber>1 AND EvidenceBoundaryEventId IS NULL)
                    THROW 51000, 'A cycle has no historical source boundary. Inspect the baseline before migrating.', 1;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_MisconceptionCycles_EvidenceBoundaryEventId",
                table: "MisconceptionCycles",
                column: "EvidenceBoundaryEventId");

            migrationBuilder.AddForeignKey(
                name: "FK_MisconceptionCycles_LearningEvents_EvidenceBoundaryEventId",
                table: "MisconceptionCycles",
                column: "EvidenceBoundaryEventId",
                principalTable: "LearningEvents",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MisconceptionCycles_LearningEvents_EvidenceBoundaryEventId",
                table: "MisconceptionCycles");

            migrationBuilder.DropIndex(
                name: "IX_MisconceptionCycles_EvidenceBoundaryEventId",
                table: "MisconceptionCycles");

            migrationBuilder.DropColumn(
                name: "EvidenceBoundaryEventId",
                table: "MisconceptionCycles");

            migrationBuilder.DropColumn(
                name: "EvidenceNotBefore",
                table: "MisconceptionCycles");
        }
    }
}
