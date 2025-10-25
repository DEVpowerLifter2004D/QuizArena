
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using QuizArena.Models;
using QuizArena.Interfaces;
using QuizArena.Data;
namespace QuizArena.Repositories
{
    public class CategoryRepository : ICategoryRepository   
    {
        private readonly AppDbContext _context;
        public CategoryRepository(AppDbContext context) {


            _context = context;

        }


        public async Task<List<Category>> GetAllCategoriesAsync()
        {
            return await _context.Categories.ToListAsync();
        }


    }
}
