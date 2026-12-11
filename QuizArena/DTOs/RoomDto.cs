using System.ComponentModel.DataAnnotations;

namespace QuizArena.DTOs
{
    public class RoomDto
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty; 

        public string RoomCode { get; set; } = string.Empty;

        public int HostId { get; set; }

        public string HostUsername { get; set; } = string.Empty; // Thêm để hiển thị tên host

        public int? QuizSetId { get; set; }  // THÊM
        public string? QuizSetTitle { get; set; }  // THÊM để hiển thị tên quiz

        public bool IsSoloMode { get; set; } = false;  // THÊM

        public string GameMode { get; set; } = "Casual";

        public string Status { get; set; } = "Waiting";

        public int CurrentQuestionIndex { get; set; }

        public DateTime CreatedAt { get; set; }

        public DateTime? StartedAt { get; set; }
        public DateTime? EndedAt { get; set; }

        public int CategoryId { get; set; }  // Giữ nếu vẫn dùng category fallback

        public int QuestionCount { get; set; } = 10;  // SỬA: Tổng số câu hỏi/room

        public int TimePerQuestion { get; set; } = 30;  // SỬA: Thời gian mỗi câu

        public int MaxPlayers { get; set; } = 50;  // THÊM

        public int CurrentPlayers { get; set; } = 1;  // THÊM: Số người hiện tại (tính từ RoomPlayers)

        public bool IsPublic { get; set; } = true;  // THÊM: Phòng công khai hay private

        public List<PlayerDto> Players { get; set; } = new(); // ← THÊM

    }
}