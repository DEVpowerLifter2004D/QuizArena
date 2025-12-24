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
     .ForMember(
         dest => dest.HostUsername,
         opt => opt.MapFrom(src => src.Host != null ? src.Host.Username : null)
     )
     .ForMember(
         dest => dest.QuizSetTitle,
         opt => opt.MapFrom(src => src.QuizSet != null ? src.QuizSet.Title : null)
     )
     .ForMember(
         dest => dest.CurrentPlayers,
         opt => opt.MapFrom(src => src.Players.Count)
     );

        }
    }
}
