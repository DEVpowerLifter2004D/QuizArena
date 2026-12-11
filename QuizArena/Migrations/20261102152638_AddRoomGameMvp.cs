using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations
{
    /// <inheritdoc />
    public partial class AddRoomGameMvp : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Closed was removed from the room state machine; keep old rows
            // usable as historical Finished rooms instead of stranding them.
            migrationBuilder.Sql("UPDATE [Rooms] SET [Status] = 'Finished' WHERE [Status] = 'Closed';");

            migrationBuilder.DropIndex(
                name: "IX_RoomPlayers_RoomId",
                table: "RoomPlayers");

            migrationBuilder.DropIndex(
                name: "IX_PlayerAnswers_RoomId",
                table: "PlayerAnswers");

            migrationBuilder.AddColumn<string>(
                name: "ConnectionStatus",
                table: "RoomPlayers",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true,
                defaultValue: "Online");

            migrationBuilder.AddColumn<DateTime>(
                name: "DisconnectedAt",
                table: "RoomPlayers",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "DoublePointsActivatedAt",
                table: "RoomPlayers",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DoublePointsTargetQuestionId",
                table: "RoomPlayers",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "DoublePointsUsed",
                table: "RoomPlayers",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "FiftyFiftyEliminatedKeys",
                table: "RoomPlayers",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "FiftyFiftyQuestionId",
                table: "RoomPlayers",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "FiftyFiftyUsed",
                table: "RoomPlayers",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "MatchId",
                table: "Results",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AnswerStatus",
                table: "PlayerAnswers",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Answered");

            migrationBuilder.AddColumn<string>(
                name: "ChosenOptionKeys",
                table: "PlayerAnswers",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "MatchId",
                table: "PlayerAnswers",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PointsAwarded",
                table: "PlayerAnswers",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "QuestionIndex",
                table: "PlayerAnswers",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ResponseTimeMs",
                table: "PlayerAnswers",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "RoomMatches",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    RoomId = table.Column<int>(type: "int", nullable: false),
                    QuizSetId = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    StartedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    EndedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    AbortedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    AbortReason = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    QuestionCount = table.Column<int>(type: "int", nullable: false),
                    TimePerQuestion = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RoomMatches", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RoomMatches_Rooms_RoomId",
                        column: x => x.RoomId,
                        principalTable: "Rooms",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "RoomQuestions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    MatchId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    QuestionId = table.Column<int>(type: "int", nullable: false),
                    QuestionIndex = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RoomQuestions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RoomQuestions_Questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "Questions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_RoomQuestions_RoomMatches_MatchId",
                        column: x => x.MatchId,
                        principalTable: "RoomMatches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_RoomPlayers_RoomId_UserId",
                table: "RoomPlayers",
                columns: new[] { "RoomId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UX_Result_Match_User",
                table: "Results",
                columns: new[] { "MatchId", "UserId" },
                unique: true,
                filter: "[MatchId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_PlayerAnswers_MatchId_UserId",
                table: "PlayerAnswers",
                columns: new[] { "MatchId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_PlayerAnswers_RoomId_QuestionId",
                table: "PlayerAnswers",
                columns: new[] { "RoomId", "QuestionId" });

            migrationBuilder.CreateIndex(
                name: "UX_PlayerAnswer_Match_User_Question",
                table: "PlayerAnswers",
                columns: new[] { "MatchId", "UserId", "QuestionId" },
                unique: true,
                filter: "[MatchId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_RoomMatches_RoomId_Status",
                table: "RoomMatches",
                columns: new[] { "RoomId", "Status" });

            migrationBuilder.CreateIndex(
                name: "UX_RoomMatch_ActivePerRoom",
                table: "RoomMatches",
                column: "RoomId",
                unique: true,
                filter: "[Status] = 'Active'");

            migrationBuilder.CreateIndex(
                name: "IX_RoomQuestions_MatchId_QuestionId",
                table: "RoomQuestions",
                columns: new[] { "MatchId", "QuestionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RoomQuestions_MatchId_QuestionIndex",
                table: "RoomQuestions",
                columns: new[] { "MatchId", "QuestionIndex" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RoomQuestions_QuestionId",
                table: "RoomQuestions",
                column: "QuestionId");

            migrationBuilder.AddForeignKey(
                name: "FK_PlayerAnswers_RoomMatches_MatchId",
                table: "PlayerAnswers",
                column: "MatchId",
                principalTable: "RoomMatches",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Results_RoomMatches_MatchId",
                table: "Results",
                column: "MatchId",
                principalTable: "RoomMatches",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_PlayerAnswers_RoomMatches_MatchId",
                table: "PlayerAnswers");

            migrationBuilder.DropForeignKey(
                name: "FK_Results_RoomMatches_MatchId",
                table: "Results");

            migrationBuilder.DropTable(
                name: "RoomQuestions");

            migrationBuilder.DropTable(
                name: "RoomMatches");

            migrationBuilder.DropIndex(
                name: "IX_RoomPlayers_RoomId_UserId",
                table: "RoomPlayers");

            migrationBuilder.DropIndex(
                name: "UX_Result_Match_User",
                table: "Results");

            migrationBuilder.DropIndex(
                name: "IX_PlayerAnswers_MatchId_UserId",
                table: "PlayerAnswers");

            migrationBuilder.DropIndex(
                name: "IX_PlayerAnswers_RoomId_QuestionId",
                table: "PlayerAnswers");

            migrationBuilder.DropIndex(
                name: "UX_PlayerAnswer_Match_User_Question",
                table: "PlayerAnswers");

            migrationBuilder.DropColumn(
                name: "ConnectionStatus",
                table: "RoomPlayers");

            migrationBuilder.DropColumn(
                name: "DisconnectedAt",
                table: "RoomPlayers");

            migrationBuilder.DropColumn(
                name: "DoublePointsActivatedAt",
                table: "RoomPlayers");

            migrationBuilder.DropColumn(
                name: "DoublePointsTargetQuestionId",
                table: "RoomPlayers");

            migrationBuilder.DropColumn(
                name: "DoublePointsUsed",
                table: "RoomPlayers");

            migrationBuilder.DropColumn(
                name: "FiftyFiftyEliminatedKeys",
                table: "RoomPlayers");

            migrationBuilder.DropColumn(
                name: "FiftyFiftyQuestionId",
                table: "RoomPlayers");

            migrationBuilder.DropColumn(
                name: "FiftyFiftyUsed",
                table: "RoomPlayers");

            migrationBuilder.DropColumn(
                name: "MatchId",
                table: "Results");

            migrationBuilder.DropColumn(
                name: "AnswerStatus",
                table: "PlayerAnswers");

            migrationBuilder.DropColumn(
                name: "ChosenOptionKeys",
                table: "PlayerAnswers");

            migrationBuilder.DropColumn(
                name: "MatchId",
                table: "PlayerAnswers");

            migrationBuilder.DropColumn(
                name: "PointsAwarded",
                table: "PlayerAnswers");

            migrationBuilder.DropColumn(
                name: "QuestionIndex",
                table: "PlayerAnswers");

            migrationBuilder.DropColumn(
                name: "ResponseTimeMs",
                table: "PlayerAnswers");

            migrationBuilder.CreateIndex(
                name: "IX_RoomPlayers_RoomId",
                table: "RoomPlayers",
                column: "RoomId");

            migrationBuilder.CreateIndex(
                name: "IX_PlayerAnswers_RoomId",
                table: "PlayerAnswers",
                column: "RoomId");
        }
    }
}
