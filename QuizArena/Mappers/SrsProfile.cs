using AutoMapper;
using QuizArena.DTOs;
using QuizArena.Models;

namespace QuizArena.Mappers
{
    /// <summary>
    /// AutoMapper profiles for SRS feature.
    ///
    /// Business-computed values (SM-2 results, quality, intervals, etc.) are
    /// mapped explicitly in the service — AutoMapper is used only for
    /// straightforward entity-to-DTO projection, never to replace business logic.
    /// </summary>
    public class SrsProfile : Profile
    {
        public SrsProfile()
        {
            CreateMap<UserReviewState, DTOs.GetReviewStateResponse>()
                .ForMember(dest => dest.IsDue, opt => opt.Ignore())
                .ForMember(dest => dest.SecondsUntilDue, opt => opt.Ignore())
                .ForMember(dest => dest.QuestionId, opt => opt.MapFrom(src => src.QuestionId))
                .ForMember(dest => dest.RepetitionCount, opt => opt.MapFrom(src => src.RepetitionCount))
                .ForMember(dest => dest.IntervalDays, opt => opt.MapFrom(src => src.IntervalDays))
                .ForMember(dest => dest.EaseFactor, opt => opt.MapFrom(src => src.EaseFactor))
                .ForMember(dest => dest.NextReviewAt, opt => opt.MapFrom(src => DateTime.SpecifyKind(src.NextReviewAt, DateTimeKind.Utc)))
                .ForMember(dest => dest.LastReviewedAt, opt => opt.MapFrom(src => src.LastReviewedAt.HasValue ? (DateTime?)DateTime.SpecifyKind(src.LastReviewedAt.Value, DateTimeKind.Utc) : null))
                .ForMember(dest => dest.LapseCount, opt => opt.MapFrom(src => src.LapseCount))
                .ForMember(dest => dest.HasState, opt => opt.MapFrom(src => true));

            CreateMap<LearningEvent, DTOs.SrsReviewHistoryDto>()
                .ForMember(dest => dest.SchedulingOutcome, opt => opt.MapFrom(src => src.SrsResult))
                .ForMember(dest => dest.QuestionId, opt => opt.MapFrom(src => src.QuestionId))
                .ForMember(dest => dest.QuestionText, opt => opt.MapFrom(src => src.Question != null ? src.Question.QuestionText : null))
                .ForMember(dest => dest.Rating, opt => opt.MapFrom(src => src.ReviewRating))
                .ForMember(dest => dest.QualityScore, opt => opt.MapFrom(src => src.QualityScore))
                .ForMember(dest => dest.ReviewMethod, opt => opt.MapFrom(src => src.ReviewMethod))
                .ForMember(dest => dest.AttemptNo, opt => opt.MapFrom(src => src.AttemptNo))
                .ForMember(dest => dest.AnsweredAt, opt => opt.MapFrom(src => DateTime.SpecifyKind(src.AnsweredAt, DateTimeKind.Utc)))
                .ForMember(dest => dest.IsCorrect, opt => opt.MapFrom(src => src.Mode == "REVIEW" ? (bool?)null : src.IsCorrect))
                .ForMember(dest => dest.Outcome, opt => opt.MapFrom(src => src.Outcome))
                .ForMember(dest => dest.NextReviewAt, opt => opt.MapFrom(src => src.Question != null ? null : default(DateTime?)))
                .ForMember(dest => dest.IntervalDays, opt => opt.MapFrom(src => src.Question != null ? null : default(int?)));
        }
    }
}
