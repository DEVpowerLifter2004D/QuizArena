using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations
{
    /// <inheritdoc />
    public partial class AddStudySessionAndAiBattleTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AiBattles",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Source = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    QuizSetId = table.Column<int>(type: "int", nullable: true),
                    CategoryId = table.Column<int>(type: "int", nullable: true),
                    GenerationMode = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    QuestionCount = table.Column<int>(type: "int", nullable: false),
                    CorrectCount = table.Column<int>(type: "int", nullable: false),
                    Accuracy = table.Column<float>(type: "real", nullable: false),
                    YourScore = table.Column<int>(type: "int", nullable: false),
                    AiScore = table.Column<int>(type: "int", nullable: false),
                    Won = table.Column<bool>(type: "bit", nullable: false),
                    Draw = table.Column<bool>(type: "bit", nullable: false),
                    BestStreak = table.Column<int>(type: "int", nullable: false),
                    XpGained = table.Column<int>(type: "int", nullable: false),
                    StartedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    FinishedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DurationSeconds = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AiBattles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AiBattles_Categories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "Categories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_AiBattles_QuizSets_QuizSetId",
                        column: x => x.QuizSetId,
                        principalTable: "QuizSets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_AiBattles_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "StudySessions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ClientKey = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Mode = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    QuizSetId = table.Column<int>(type: "int", nullable: true),
                    CategoryId = table.Column<int>(type: "int", nullable: true),
                    StartedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    FinishedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DurationSeconds = table.Column<int>(type: "int", nullable: false),
                    TotalQuestions = table.Column<int>(type: "int", nullable: false),
                    CorrectCount = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StudySessions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_StudySessions_Categories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "Categories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_StudySessions_QuizSets_QuizSetId",
                        column: x => x.QuizSetId,
                        principalTable: "QuizSets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_StudySessions_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "AiBattleAnswers",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    BattleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    QuestionIndex = table.Column<int>(type: "int", nullable: false),
                    QuestionId = table.Column<int>(type: "int", nullable: true),
                    FocusArea = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ChosenOptionKey = table.Column<string>(type: "nvarchar(5)", maxLength: 5, nullable: false),
                    TimeSpent = table.Column<int>(type: "int", nullable: false),
                    IsCorrect = table.Column<bool>(type: "bit", nullable: false),
                    Gained = table.Column<int>(type: "int", nullable: false),
                    AnsweredAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AiBattleAnswers", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AiBattleAnswers_AiBattles_BattleId",
                        column: x => x.BattleId,
                        principalTable: "AiBattles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AiBattleAnswers_Questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "Questions",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "StudyAnswers",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    SessionId = table.Column<int>(type: "int", nullable: false),
                    QuestionId = table.Column<int>(type: "int", nullable: false),
                    AttemptNo = table.Column<int>(type: "int", nullable: false),
                    ChosenOptionKey = table.Column<string>(type: "nvarchar(5)", maxLength: 5, nullable: true),
                    IsCorrect = table.Column<bool>(type: "bit", nullable: true),
                    TimeSpentSeconds = table.Column<int>(type: "int", nullable: true),
                    AnsweredAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StudyAnswers", x => x.Id);
                    table.ForeignKey(
                        name: "FK_StudyAnswers_Questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "Questions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_StudyAnswers_StudySessions_SessionId",
                        column: x => x.SessionId,
                        principalTable: "StudySessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AiBattleAnswers_BattleId",
                table: "AiBattleAnswers",
                column: "BattleId");

            migrationBuilder.CreateIndex(
                name: "IX_AiBattleAnswers_QuestionId",
                table: "AiBattleAnswers",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_AiBattles_CategoryId",
                table: "AiBattles",
                column: "CategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_AiBattles_QuizSetId",
                table: "AiBattles",
                column: "QuizSetId");

            migrationBuilder.CreateIndex(
                name: "IX_AiBattles_UserId_FinishedAt",
                table: "AiBattles",
                columns: new[] { "UserId", "FinishedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_StudyAnswers_QuestionId",
                table: "StudyAnswers",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_StudyAnswers_SessionId",
                table: "StudyAnswers",
                column: "SessionId");

            migrationBuilder.CreateIndex(
                name: "IX_StudySessions_CategoryId",
                table: "StudySessions",
                column: "CategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_StudySessions_ClientKey",
                table: "StudySessions",
                column: "ClientKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_StudySessions_QuizSetId",
                table: "StudySessions",
                column: "QuizSetId");

            migrationBuilder.CreateIndex(
                name: "IX_StudySessions_UserId_CategoryId_StartedAt",
                table: "StudySessions",
                columns: new[] { "UserId", "CategoryId", "StartedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_StudySessions_UserId_StartedAt",
                table: "StudySessions",
                columns: new[] { "UserId", "StartedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AiBattleAnswers");

            migrationBuilder.DropTable(
                name: "StudyAnswers");

            migrationBuilder.DropTable(
                name: "AiBattles");

            migrationBuilder.DropTable(
                name: "StudySessions");
        }
    }
}
