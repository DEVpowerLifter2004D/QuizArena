using AutoMapper;
using QuizArena.DTOs;
using QuizArena.Models;

namespace QuizArena.Mappers;

public class MisconceptionProfile : Profile
{
    public MisconceptionProfile()
    {
        CreateMap<UserMisconception, MisconceptionDto>()
            .ForMember(x => x.ConceptName, o => o.MapFrom(x => x.Concept.Name))
            .ForMember(x => x.SubTopicId, o => o.MapFrom(x => x.Concept.SubTopicId));
        CreateMap<UserMisconception, MisconceptionDetailDto>()
            .IncludeBase<UserMisconception, MisconceptionDto>()
            .ForMember(x => x.CurrentCycle, o => o.Ignore())
            .ForMember(x => x.EvidenceSummary, o => o.Ignore());
        CreateMap<MisconceptionCycle, MisconceptionCycleDto>();
        CreateMap<MisconceptionEvidence, MisconceptionEvidenceDto>()
            .ForMember(x => x.CycleId, o => o.MapFrom(x => x.MisconceptionCycleId))
            .ForMember(x => x.CycleNumber, o => o.MapFrom(x => x.Cycle.CycleNumber))
            .ForMember(x => x.QuestionText, o => o.MapFrom(x => x.QuestionTextSnapshot))
            .ForMember(x => x.ConceptName, o => o.MapFrom(x => x.ConceptNameSnapshot))
            .ForMember(x => x.MappingSource, o => o.MapFrom(x => x.MappingSourceSnapshot))
            .ForMember(x => x.MappingConfidence, o => o.MapFrom(x => x.MappingConfidenceSnapshot))
            .ForMember(x => x.Outcome, o => o.MapFrom(x => x.OutcomeSnapshot));
        CreateMap<MisconceptionStateTransition, MisconceptionTransitionDto>()
            .ForMember(x => x.CycleId, o => o.MapFrom(x => x.MisconceptionCycleId))
            .ForMember(x => x.CycleNumber, o => o.MapFrom(x => x.Cycle.CycleNumber));
    }
}
