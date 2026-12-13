namespace QuizArena.Models;

/// <summary>Optimistic fence shared by every writer of one user's mastery projection.</summary>
public class UserLearningProgress
{
    public int UserId { get; set; }
    public Guid Version { get; set; } = Guid.NewGuid();
}
