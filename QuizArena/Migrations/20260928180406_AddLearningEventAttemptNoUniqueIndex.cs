using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations
{
    /// <inheritdoc />
    public partial class AddLearningEventAttemptNoUniqueIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_LearningEvents_UserId_QuestionId_Mode_AttemptNo",
                table: "LearningEvents",
                columns: new[] { "UserId", "QuestionId", "Mode", "AttemptNo" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_LearningEvents_UserId_QuestionId_Mode_AttemptNo",
                table: "LearningEvents");
        }
    }
}
