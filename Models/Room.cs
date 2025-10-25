
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
   
        public class Room
        {
            [Key]
            public int Id { get; set; }

            [Required]
            [MaxLength(10)]
            public string RoomCode { get; set; } = string.Empty;

            [Required]
            public int HostId { get; set; }

            public int? Player2Id { get; set; } // Nullable vì phòng mới tạo chưa có người thứ 2

            [Required]
            [MaxLength(20)]
            public string Status { get; set; } = "Open"; // Open, Full, Finished

            [Required]
            public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

            // Navigation properties
            [JsonIgnore]
            public User Host { get; set; } = null!;

            [JsonIgnore]
            public User? Player2 { get; set; }

            [JsonIgnore]
            public List<Result> Results { get; set; } = new List<Result>();
        }
    
}
