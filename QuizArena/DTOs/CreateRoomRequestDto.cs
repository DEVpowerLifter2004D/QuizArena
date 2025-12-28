using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class CreateRoomRequestDto
    {
        [Required]
        public string Title { get; set; } = string.Empty;  // Tên phòng hoặc dùng QuizSet title

        public int? QuizSetId { get; set; }  // Nếu dùng QuizSet có sẵn

        public int CategoryId { get; set; }  // Nếu random từ category

        [Required]
        [Range(5, 50)]
        public int QuestionCount { get; set; } = 10;

        [Required]
        [Range(10, 60)]
        public int TimePerQuestion { get; set; } = 30;

        [Required]
        [Range(1, 100)]
        public int MaxPlayers { get; set; } = 50;

        public bool IsPublic { get; set; } = true;

        public bool IsSoloMode { get; set; } = false;
    }
}

