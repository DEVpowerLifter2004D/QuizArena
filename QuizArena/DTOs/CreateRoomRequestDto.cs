using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class CreateRoomRequestDto
    {
        [Required]
        public string Title { get; set; } = string.Empty;

        [Required]  // ✅ BẮT BUỘC phải có QuizSetId
        public int QuizSetId { get; set; }  // ← SỬA: Bỏ nullable

        // ❌ XÓA CategoryId - Không dùng nữa
        // public int CategoryId { get; set; }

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

        // ✅ THÊM GameMode
        [MaxLength(20)]
        public string GameMode { get; set; } = "Casual";  // ← THÊM

        // ❌ XÓA IsSoloMode - Không dùng nữa
        // public bool IsSoloMode { get; set; } = false;
    }
}