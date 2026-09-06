using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations
{
    /// <inheritdoc />
    public partial class AddQuickMatchTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "QuickMatchMatches",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    PlayerAId = table.Column<int>(type: "int", nullable: false),
                    PlayerBId = table.Column<int>(type: "int", nullable: false),
                    TopicId = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    PlayerAScore = table.Column<int>(type: "int", nullable: false),
                    PlayerBScore = table.Column<int>(type: "int", nullable: false),
                    RatingDeltaA = table.Column<int>(type: "int", nullable: false),
                    RatingDeltaB = table.Column<int>(type: "int", nullable: false),
                    CurrentQuestionIndex = table.Column<int>(type: "int", nullable: false),
                    QuestionSentAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    StartedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    FinishedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_QuickMatchMatches", x => x.Id);
                    table.ForeignKey(
                        name: "FK_QuickMatchMatches_Categories_TopicId",
                        column: x => x.TopicId,
                        principalTable: "Categories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_QuickMatchMatches_Users_PlayerAId",
                        column: x => x.PlayerAId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_QuickMatchMatches_Users_PlayerBId",
                        column: x => x.PlayerBId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "UserQuestionHistories",
                columns: table => new
                {
                    UserId = table.Column<int>(type: "int", nullable: false),
                    QuestionId = table.Column<int>(type: "int", nullable: false),
                    LastSeenAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CorrectCount = table.Column<int>(type: "int", nullable: false),
                    WrongCount = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserQuestionHistories", x => new { x.UserId, x.QuestionId });
                    table.ForeignKey(
                        name: "FK_UserQuestionHistories_Questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "Questions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_UserQuestionHistories_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "QuickMatchMatchQuestions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    MatchId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    QuestionId = table.Column<int>(type: "int", nullable: false),
                    QuestionOrder = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_QuickMatchMatchQuestions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_QuickMatchMatchQuestions_Questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "Questions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_QuickMatchMatchQuestions_QuickMatchMatches_MatchId",
                        column: x => x.MatchId,
                        principalTable: "QuickMatchMatches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "QuickMatchAnswers",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    MatchId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    MatchQuestionId = table.Column<int>(type: "int", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    SelectedOptionKey = table.Column<string>(type: "nvarchar(5)", maxLength: 5, nullable: false),
                    IsCorrect = table.Column<bool>(type: "bit", nullable: false),
                    ResponseTime = table.Column<int>(type: "int", nullable: false),
                    Score = table.Column<int>(type: "int", nullable: false),
                    AnsweredAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_QuickMatchAnswers", x => x.Id);
                    table.ForeignKey(
                        name: "FK_QuickMatchAnswers_QuickMatchMatchQuestions_MatchQuestionId",
                        column: x => x.MatchQuestionId,
                        principalTable: "QuickMatchMatchQuestions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_QuickMatchAnswers_QuickMatchMatches_MatchId",
                        column: x => x.MatchId,
                        principalTable: "QuickMatchMatches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_QuickMatchAnswers_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_QuickMatchAnswers_MatchId_UserId_MatchQuestionId",
                table: "QuickMatchAnswers",
                columns: new[] { "MatchId", "UserId", "MatchQuestionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_QuickMatchAnswers_MatchQuestionId",
                table: "QuickMatchAnswers",
                column: "MatchQuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_QuickMatchAnswers_UserId",
                table: "QuickMatchAnswers",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_QuickMatchMatches_PlayerAId",
                table: "QuickMatchMatches",
                column: "PlayerAId");

            migrationBuilder.CreateIndex(
                name: "IX_QuickMatchMatches_PlayerBId",
                table: "QuickMatchMatches",
                column: "PlayerBId");

            migrationBuilder.CreateIndex(
                name: "IX_QuickMatchMatches_TopicId",
                table: "QuickMatchMatches",
                column: "TopicId");

            migrationBuilder.CreateIndex(
                name: "IX_QuickMatchMatchQuestions_MatchId_QuestionOrder",
                table: "QuickMatchMatchQuestions",
                columns: new[] { "MatchId", "QuestionOrder" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_QuickMatchMatchQuestions_QuestionId",
                table: "QuickMatchMatchQuestions",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_UserQuestionHistories_QuestionId",
                table: "UserQuestionHistories",
                column: "QuestionId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "QuickMatchAnswers");

            migrationBuilder.DropTable(
                name: "UserQuestionHistories");

            migrationBuilder.DropTable(
                name: "QuickMatchMatchQuestions");

            migrationBuilder.DropTable(
                name: "QuickMatchMatches");
        }
    }
}
