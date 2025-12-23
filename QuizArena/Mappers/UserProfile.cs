using AutoMapper;
using Microsoft.AspNetCore.Mvc;
using QuizArena.Models;
 using QuizArena.Dtos;
using QuizArena.DTOs;
namespace QuizArena.Mappers
{
    public class UserProfile : Profile
    {

        public UserProfile() { 
            CreateMap<User, UserDto>();
            CreateMap<RegisterDto, User>().ReverseMap();
            CreateMap<Question, QuestionDto>().ReverseMap();
            CreateMap<Category, CategoryDto>().ReverseMap();
            CreateMap<Room, RoomDto>()
                            .ReverseMap();
        }
    }
}
