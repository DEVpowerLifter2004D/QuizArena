using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    // Dap an cua 1 cau hoi.
    // Thay the cho OptionA/B/C/D co dinh - co the them bao nhieu dap an cung duoc.
    //
    // Vi du MultipleChoice (4 dap an):
    //   { Key="A", Text="Paris",  IsCorrect=true  }
    //   { Key="B", Text="London", IsCorrect=false }
    //   { Key="C", Text="Berlin", IsCorrect=false }
    //   { Key="D", Text="Rome",   IsCorrect=false }
    //
    // Vi du TrueFalse (2 dap an):
    //   { Key="A", Text="Dung", IsCorrect=true  }
    //   { Key="B", Text="Sai",  IsCorrect=false }
    //
    // Vi du MultipleCorrect (nhieu dap an dung):
    //   { Key="A", Text="Python", IsCorrect=true  }
    //   { Key="B", Text="Java",   IsCorrect=true  }
    //   { Key="C", Text="HTML",   IsCorrect=false }
    //   { Key="D", Text="C#",     IsCorrect=true  }
    public class QuestionOption
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int QuestionId { get; set; }
        [JsonIgnore]
        public Question Question { get; set; } = null!;

        // "A" / "B" / "C" / "D" / "E"... de hien thi va luu PlayerAnswer
        [Required]
        [MaxLength(5)]
        public string Key { get; set; } = string.Empty;

        [Required]
        [MaxLength(500)]
        public string Text { get; set; } = string.Empty;

        // URL anh cho dap an (optional - de mo rong sau)
        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        public bool IsCorrect { get; set; } = false;

        // Thu tu hien thi (de sort: 1, 2, 3, 4...)
        public int DisplayOrder { get; set; } = 0;
    }
}