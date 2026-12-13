using Microsoft.EntityFrameworkCore;
using QuizArena.Models;

namespace QuizArena.Data;

/// <summary>SQL Server constraints protecting diagnosis identity, cycle ownership and history.</summary>
internal static class MisconceptionModelConfiguration
{
    public static void Configure(ModelBuilder builder)
    {
        builder.Entity<LearningEvent>().Property(e => e.DiagnosisProcessedAt).IsConcurrencyToken();
        builder.Entity<LearningEvent>().HasAlternateKey(e => new { e.Id, e.UserId, e.QuestionId });
        builder.Entity<LearningEvent>().HasAlternateKey(e => new { e.Id, e.UserId });
        builder.Entity<UserMisconception>(e =>
        {
            e.HasIndex(x => new { x.UserId, x.ConceptId }).IsUnique();
            e.HasAlternateKey(x => new { x.Id, x.UserId });
            e.HasIndex(x => new { x.UserId, x.Status });
            e.HasIndex(x => new { x.UserId, x.UpdatedAt, x.Id });
            e.HasIndex(x => new { x.ConceptId, x.Status });
            e.Property(x => x.RowVersion).IsRowVersion();
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Concept).WithMany().HasForeignKey(x => x.ConceptId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.LastEvidenceLearningEvent).WithMany()
                .HasForeignKey(x => new { x.LastEvidenceLearningEventId, x.UserId })
                .HasPrincipalKey(x => new { x.Id, x.UserId }).OnDelete(DeleteBehavior.Restrict);
            e.ToTable(t => t.HasCheckConstraint("CK_UserMisconceptions_Status", "[Status] IN ('PENDING','ACTIVE','VERIFYING','RESOLVED')"));
        });
        builder.Entity<MisconceptionCycle>(e =>
        {
            e.HasAlternateKey(x => new { x.Id, x.UserMisconceptionId });
            e.HasIndex(x => new { x.UserMisconceptionId, x.CycleNumber }).IsUnique();
            e.HasIndex(x => x.UserMisconceptionId).IsUnique().HasFilter("[EndedAt] IS NULL");
            e.HasOne(x => x.UserMisconception).WithMany(x => x.Cycles)
                .HasForeignKey(x => x.UserMisconceptionId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.EvidenceBoundaryEvent).WithMany().HasForeignKey(x => x.EvidenceBoundaryEventId)
                .OnDelete(DeleteBehavior.Restrict);
            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_MisconceptionCycles_Number", "[CycleNumber] > 0");
                t.HasCheckConstraint("CK_MisconceptionCycles_Status", "([EndedAt] IS NULL AND [Status] IN ('PENDING','ACTIVE','VERIFYING','REOPEN_PENDING')) OR ([EndedAt] IS NOT NULL AND [Status] IN ('RESOLVED','FAILED'))");
            });
        });
        builder.Entity<MisconceptionEvidence>(e =>
        {
            // One question may map to several concepts: idempotency is per event/concept.
            e.HasIndex(x => new { x.LearningEventId, x.UserMisconceptionId }).IsUnique();
            e.HasIndex(x => new { x.MisconceptionCycleId, x.Type, x.QuestionId });
            e.HasIndex(x => x.QuestionId);
            e.HasOne(x => x.UserMisconception).WithMany(x => x.Evidences)
                .HasForeignKey(x => new { x.UserMisconceptionId, x.UserId })
                .HasPrincipalKey(x => new { x.Id, x.UserId }).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Cycle).WithMany(x => x.Evidences)
                .HasForeignKey(x => new { x.MisconceptionCycleId, x.UserMisconceptionId })
                .HasPrincipalKey(x => new { x.Id, x.UserMisconceptionId }).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Question).WithMany().HasForeignKey(x => x.QuestionId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.LearningEvent).WithMany()
                .HasForeignKey(x => new { x.LearningEventId, x.UserId, x.QuestionId })
                .HasPrincipalKey(x => new { x.Id, x.UserId, x.QuestionId }).OnDelete(DeleteBehavior.Restrict);
            e.ToTable(t => t.HasCheckConstraint("CK_MisconceptionEvidence_Type", "[Type] IN ('SUPPORTING','RECOVERY')"));
        });
        builder.Entity<MisconceptionStateTransition>(e =>
        {
            e.HasIndex(x => new { x.UserMisconceptionId, x.CreatedAt });
            e.HasIndex(x => new { x.UserMisconceptionId, x.LearningEventId, x.ToState }).IsUnique();
            e.HasOne(x => x.UserMisconception).WithMany(x => x.Transitions)
                .HasForeignKey(x => new { x.UserMisconceptionId, x.UserId })
                .HasPrincipalKey(x => new { x.Id, x.UserId }).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Cycle).WithMany(x => x.Transitions)
                .HasForeignKey(x => new { x.MisconceptionCycleId, x.UserMisconceptionId })
                .HasPrincipalKey(x => new { x.Id, x.UserMisconceptionId }).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.LearningEvent).WithMany()
                .HasForeignKey(x => new { x.LearningEventId, x.UserId })
                .HasPrincipalKey(x => new { x.Id, x.UserId }).OnDelete(DeleteBehavior.Restrict);
            e.ToTable(t => t.HasCheckConstraint("CK_MisconceptionStateTransitions_Change", "[FromState] <> [ToState]"));
        });
    }
}
