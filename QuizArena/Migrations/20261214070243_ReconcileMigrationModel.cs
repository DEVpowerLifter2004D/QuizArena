using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QuizArena.Migrations
{
    /// <summary>
    /// Metadata-only checkpoint generated after making the historical StudyAnswers
    /// FK index explicit and pairing QuizSet.Rooms with Room.QuizSetId.
    /// The legacy QuizSetId1 column, index, FK and stored values remain intact.
    /// </summary>
    public partial class ReconcileMigrationModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // No DDL or data changes: the existing migration chain already creates
            // the intended schema. The designer records the corrected navigation map.
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // No schema changes to undo. No learning data or legacy Room values are removed.
        }
    }
}
