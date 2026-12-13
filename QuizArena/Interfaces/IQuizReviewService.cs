using QuizArena.Models;
namespace QuizArena.Interfaces;
public interface IQuizReviewService
{
    Task StageAsync(IReadOnlyList<LearningEvent> events, CancellationToken cancellationToken = default);
}
