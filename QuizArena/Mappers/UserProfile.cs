// Mappers/UserProfile.cs
using AutoMapper;
using QuizArena.Dtos;
using QuizArena.DTOs;
using QuizArena.Models;

namespace QuizArena.Mappers
{
    public class UserProfile : Profile
    {
        public UserProfile()
        {
            CreateMap<User, UserDto>();
            CreateMap<RegisterDto, User>().ReverseMap();
            CreateMap<QuestionOption, QuestionOptionDto>().ReverseMap();
            CreateMap<Question, QuestionDto>()
                .ForMember(dest => dest.UserId, opt => opt.MapFrom(src => src.CreatorId))
                .ForMember(dest => dest.OptionA, opt => opt.MapFrom(src => src.Options.OrderBy(o => o.DisplayOrder).Select(o => o.Text).FirstOrDefault()))
                .ForMember(dest => dest.OptionB, opt => opt.MapFrom(src => src.Options.OrderBy(o => o.DisplayOrder).Skip(1).Select(o => o.Text).FirstOrDefault()))
                .ForMember(dest => dest.OptionC, opt => opt.MapFrom(src => src.Options.OrderBy(o => o.DisplayOrder).Skip(2).Select(o => o.Text).FirstOrDefault()))
                .ForMember(dest => dest.OptionD, opt => opt.MapFrom(src => src.Options.OrderBy(o => o.DisplayOrder).Skip(3).Select(o => o.Text).FirstOrDefault()))
                .ForMember(dest => dest.CorrectAnswer, opt => opt.MapFrom(src => src.Options.OrderBy(o => o.DisplayOrder).Where(o => o.IsCorrect).Select(o => o.Text).FirstOrDefault()));
            CreateMap<QuestionDto, Question>()
                .ForMember(dest => dest.Options, opt => opt.Ignore())
                .ForMember(dest => dest.CalibratedDifficulty, opt => opt.Ignore())
                .ForMember(dest => dest.CalibrationVersion, opt => opt.Ignore())
                .ForMember(dest => dest.CreatorId, opt => opt.MapFrom(src => src.UserId))
                .ForMember(dest => dest.Creator, opt => opt.Ignore())
                .ForMember(dest => dest.Category, opt => opt.Ignore())
                .ForMember(dest => dest.QuizSet, opt => opt.Ignore())
                .ForMember(dest => dest.PlayerAnswers, opt => opt.Ignore())
                .ForMember(dest => dest.BookmarkedByUsers, opt => opt.Ignore())
                .ForMember(dest => dest.CreatedAt, opt => opt.Ignore())
                // Phase 1 governance: approval state is server-controlled.
                // Client-supplied IsApproved is NEVER mapped; the service sets it explicitly.
                .ForMember(dest => dest.IsApproved, opt => opt.Ignore());
            CreateMap<Category, CategoryDto>().ReverseMap();

            // 🔥 MAPPING CHO ROOM
            CreateMap<Room, RoomDto>()
                .ForMember(dest => dest.HostUsername,
                    opt => opt.MapFrom(src => src.Host != null ? src.Host.Username : "Unknown"))
                .ForMember(dest => dest.QuizSetTitle,
                    opt => opt.MapFrom(src => src.QuizSet != null ? src.QuizSet.Title : null))
                .ForMember(dest => dest.CurrentPlayers,
                    opt => opt.MapFrom(src => src.Players != null ? src.Players.Count : 0))
                .ForMember(dest => dest.Players,
                    opt => opt.MapFrom(src => src.Players)); // ← AutoMapper sẽ dùng RoomPlayer → PlayerDto mapping

            // 🔥 MAPPING CHO PLAYER (QUAN TRỌNG)
            CreateMap<RoomPlayer, PlayerDto>()
      .ForMember(dest => dest.UserId, opt => opt.MapFrom(src => src.UserId))
      .ForMember(dest => dest.User, opt => opt.MapFrom(src => new UserBasicDto
      {
          Id = src.User.Id,
          Username = src.User.Username,
          AvatarUrl = src.User.AvatarUrl
      }))
      .ForMember(dest => dest.Username, opt => opt.MapFrom(src => src.User != null ? src.User.Username : string.Empty))
      .ForMember(dest => dest.AvatarUrl, opt => opt.MapFrom(src => src.User != null ? src.User.AvatarUrl : null))
      .ForMember(dest => dest.Score, opt => opt.MapFrom(src => src.Score))
      .ForMember(dest => dest.IsReady, opt => opt.MapFrom(src => src.IsReady))
      .ForMember(dest => dest.JoinedAt, opt => opt.MapFrom(src => src.JoinedAt))
      .ForMember(dest => dest.ConnectionStatus, opt => opt.MapFrom(src => src.ConnectionStatus ?? "Online"))

      // 🔥 TÍNH ĐÚNG SỐ CÂU ĐÚNG / TỔNG CÂU ĐÃ TRẢ LỜI
      .ForMember(dest => dest.CorrectAnswers, opt => opt.MapFrom(src =>
          src.Room != null && src.Room.PlayerAnswers != null
              ? src.Room.PlayerAnswers
                  .Count(pa => pa.UserId == src.UserId && pa.IsCorrect)
              : 0))
      .ForMember(dest => dest.TotalAnswers, opt => opt.MapFrom(src =>
          src.Room != null && src.Room.PlayerAnswers != null
              ? src.Room.PlayerAnswers
                  .Count(pa => pa.UserId == src.UserId)
              : 0));

            // QuizSet mappings
            CreateMap<QuizSet, QuizSetDto>()
                .ForMember(dest => dest.CreatorUsername, opt => opt.MapFrom(src => src.Creator.Username))
                .ForMember(dest => dest.CategoryName, opt => opt.MapFrom(src => src.Category != null ? src.Category.Name : null))
                .ForMember(dest => dest.QuestionCount, opt => opt.MapFrom(src => src.Questions.Count));

            CreateMap<QuizSet, QuizSetDetailDto>()
                .ForMember(dest => dest.CreatorUsername, opt => opt.MapFrom(src => src.Creator.Username))
                .ForMember(dest => dest.CategoryName, opt => opt.MapFrom(src => src.Category != null ? src.Category.Name : null))
                .ForMember(dest => dest.QuestionCount, opt => opt.MapFrom(src => src.Questions.Count));

            CreateMap<CreateQuizSetDto, QuizSet>();

            // Result mapping
            CreateMap<Result, GameHistoryDto>()
        .ForMember(dest => dest.RoomTitle, opt => opt.MapFrom(src =>
            src.Room != null ? src.Room.Title ?? "Unknown Room" : "Unknown Room"))
        .ForMember(dest => dest.QuizSetTitle, opt => opt.MapFrom(src =>
            src.Room != null && src.Room.QuizSet != null ? src.Room.QuizSet.Title : "Random Category"))
        .ForMember(dest => dest.TotalPlayers, opt => opt.MapFrom(src =>
            src.Room != null && src.Room.Players != null ? src.Room.Players.Count : 0))
        .ForMember(dest => dest.PlayedAt, opt => opt.MapFrom(src => src.FinishedAt))  // ← SỬA
        .ForMember(dest => dest.IsWin, opt => opt.MapFrom(src => src.FinalRank == 1)) // ← SỬA
        .ForMember(dest => dest.MyScore, opt => opt.MapFrom(src => src.TotalScore))   // ← ĐƠN GIẢN HÓA
        .ForMember(dest => dest.MyRank, opt => opt.MapFrom(src => src.FinalRank));    // ← SỬA
        }
    }
}
