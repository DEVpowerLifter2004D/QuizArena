namespace QuizArena.DTOs
{
    // DTOs/UpdateRoomSettingsDto.cs
    public class UpdateRoomSettingsDto
    {
        public int? QuizSetId { get; set; }  // null = chơi random
        public int? CategoryId { get; set; } // chỉ dùng nếu QuizSetId = null
        public int? QuestionCount { get; set; }
        public int? TimePerQuestion { get; set; }
    }
}
