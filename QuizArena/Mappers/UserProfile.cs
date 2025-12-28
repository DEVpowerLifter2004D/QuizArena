using AutoMapper;
using Microsoft.AspNetCore.Mvc;
using QuizArena.Models;
 using QuizArena.Dtos;
using QuizArena.DTOs;
namespace QuizArena.Mappers
{
    public class UserProfile : Profile
    {

        public UserProfile()
        {
            CreateMap<User, UserDto>();
            CreateMap<RegisterDto, User>().ReverseMap();
            CreateMap<Question, QuestionDto>().ReverseMap();
            CreateMap<Category, CategoryDto>().ReverseMap();

            CreateMap<Room, RoomDto>()
                .ForMember(dest => dest.HostUsername,
                    opt => opt.MapFrom(src => src.Host != null ? src.Host.Username : null))
                .ForMember(dest => dest.QuizSetTitle,
                    opt => opt.MapFrom(src => src.QuizSet != null ? src.QuizSet.Title : null))
                .ForMember(dest => dest.CurrentPlayers,
                    opt => opt.MapFrom(src => src.Players != null ? src.Players.Count : 0))
                .ForMember(dest => dest.Players,
                    opt => opt.MapFrom(src => src.Players.Select(p => new PlayerDto
                    {
                        UserId = p.UserId,
                        Username = p.User != null ? p.User.Username : "Unknown",
                        Score = p.Score,
                        IsReady = p.IsReady,
                        CorrectAnswers = src.PlayerAnswers.Count(pa => pa.UserId == p.UserId && pa.IsCorrect),
                        TotalAnswers = src.PlayerAnswers.Count(pa => pa.UserId == p.UserId)
                    })));




            CreateMap<QuizSet, QuizSetDto>()
                .ForMember(dest => dest.CreatorId, opt => opt.MapFrom(src => src.CreatorId))
    .ForMember(dest => dest.CreatorUsername, opt => opt.MapFrom(src => src.Creator.Username))
    .ForMember(dest => dest.CategoryName, opt => opt.MapFrom(src => src.Category != null ? src.Category.Name : null))
    .ForMember(dest => dest.QuestionCount, opt => opt.MapFrom(src => src.Questions.Count));

            CreateMap<QuizSet, QuizSetDetailDto>()
                .ForMember(dest => dest.CreatorUsername, opt => opt.MapFrom(src => src.Creator.Username))
                .ForMember(dest => dest.CategoryName, opt => opt.MapFrom(src => src.Category != null ? src.Category.Name : null))
                .ForMember(dest => dest.QuestionCount, opt => opt.MapFrom(src => src.Questions.Count));

            CreateMap<CreateQuizSetDto, QuizSet>();


        }
    }
    }

