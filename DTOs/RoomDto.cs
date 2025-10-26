// DTOs/RoomDto.cs
using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class RoomDto
    {
        public int Id { get; set; }

        [Required]
        [MaxLength(10)]
        public string RoomCode { get; set; } = string.Empty;

        [Required]
        public int HostId { get; set; }

        public int? Player2Id { get; set; }

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Open";

        [Required]
        public DateTime CreatedAt { get; set; }

        public int? CategoryId { get; set; } // Để chọn danh mục câu hỏi
    }
}