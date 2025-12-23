
using QuizArena.Models;
namespace QuizArena.Interfaces
{
    public interface ICategoryRepository
    {

        Task<List<Category>> GetAllCategoriesAsync();
    }
}
