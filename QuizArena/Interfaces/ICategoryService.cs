using System.Collections.Generic;
using System.Threading.Tasks;
using QuizArena.DTOs;

namespace QuizArena.Interfaces
{
    public interface ICategoryService
    {
        Task<List<CategoryDto>> GetAllCategoriesAsync();
    }
}