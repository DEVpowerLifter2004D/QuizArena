using FluentValidation;
using QuizArena.DTOs;
using QuizArena.Models;

namespace QuizArena.Validation;

public class MisconceptionPageQueryValidator : AbstractValidator<MisconceptionPageQuery>
{
    public MisconceptionPageQueryValidator()
    {
        RuleFor(x => x.Page).InclusiveBetween(1, 1_000_000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

public class MisconceptionQueryValidator : AbstractValidator<MisconceptionQuery>
{
    public MisconceptionQueryValidator()
    {
        Include(new MisconceptionPageQueryValidator());
        RuleFor(x => x.ConceptId).GreaterThan(0).When(x => x.ConceptId.HasValue);
        RuleFor(x => x.Status).Must(x => x == null || MisconceptionStatuses.All.Contains(x));
    }
}

public class MisconceptionEvidenceQueryValidator : AbstractValidator<MisconceptionEvidenceQuery>
{
    public MisconceptionEvidenceQueryValidator()
    {
        Include(new MisconceptionPageQueryValidator());
        RuleFor(x => x.CycleId).GreaterThan(0).When(x => x.CycleId.HasValue);
        RuleFor(x => x.Type).Must(x => x == null ||
            x == MisconceptionEvidenceTypes.Supporting || x == MisconceptionEvidenceTypes.Recovery);
    }
}
