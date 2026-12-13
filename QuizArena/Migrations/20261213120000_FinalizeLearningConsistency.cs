using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations;

/// <summary>Additive metadata only. Historical answers, order, hashes and receipts remain unknown/null.</summary>
public partial class FinalizeLearningConsistency : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<Guid>("CalibrationVersion", "Questions", type: "uniqueidentifier", nullable: false, defaultValue: Guid.Empty);
        migrationBuilder.AddColumn<int>("SessionSequence", "LearningEvents", type: "int", nullable: true);
        migrationBuilder.AddColumn<string>("SrsResult", "LearningEvents", type: "nvarchar(40)", maxLength: 40, nullable: true);
        migrationBuilder.AddColumn<int>("SessionSequence", "StudyAnswers", type: "int", nullable: true);
        migrationBuilder.AddColumn<string>("ChosenOptionKeysJson", "StudyAnswers", type: "nvarchar(max)", nullable: true);
        migrationBuilder.AddColumn<string>("PayloadHash", "StudySessions", type: "nvarchar(64)", maxLength: 64, nullable: true);
        migrationBuilder.AddColumn<int>("PayloadHashVersion", "StudySessions", type: "int", nullable: true);
        migrationBuilder.AddCheckConstraint("CK_LearningEvents_SessionSequence", "LearningEvents", "[SessionSequence] IS NULL OR [SessionSequence] > 0");
        migrationBuilder.AddCheckConstraint("CK_StudyAnswers_SessionSequence", "StudyAnswers", "[SessionSequence] IS NULL OR [SessionSequence] > 0");
        migrationBuilder.CreateIndex("IX_LearningEvents_SessionId_SessionSequence", "LearningEvents", new[] { "SessionId", "SessionSequence" }, unique: true, filter: "[SessionSequence] IS NOT NULL");
        migrationBuilder.CreateIndex("IX_StudyAnswers_SessionId_SessionSequence", "StudyAnswers", new[] { "SessionId", "SessionSequence" }, unique: true, filter: "[SessionSequence] IS NOT NULL");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Metadata rollback is destructive: complete selections, ordering, hashes and outcomes are lost.
        // Base learning rows survive, but re-upgrading cannot reconstruct this metadata. Back up/rehearse first.
        migrationBuilder.DropIndex("IX_LearningEvents_SessionId_SessionSequence", "LearningEvents");
        migrationBuilder.DropIndex("IX_StudyAnswers_SessionId_SessionSequence", "StudyAnswers");
        migrationBuilder.DropCheckConstraint("CK_LearningEvents_SessionSequence", "LearningEvents");
        migrationBuilder.DropCheckConstraint("CK_StudyAnswers_SessionSequence", "StudyAnswers");
        migrationBuilder.DropColumn("CalibrationVersion", "Questions");
        migrationBuilder.DropColumn("SessionSequence", "LearningEvents");
        migrationBuilder.DropColumn("SrsResult", "LearningEvents");
        migrationBuilder.DropColumn("SessionSequence", "StudyAnswers");
        migrationBuilder.DropColumn("ChosenOptionKeysJson", "StudyAnswers");
        migrationBuilder.DropColumn("PayloadHash", "StudySessions");
        migrationBuilder.DropColumn("PayloadHashVersion", "StudySessions");
    }
}
