using Microsoft.EntityFrameworkCore;
using QuizArena.Models;

namespace QuizArena.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public DbSet<UserMisconception> UserMisconceptions { get; set; } = null!;
        public DbSet<MisconceptionCycle> MisconceptionCycles { get; set; } = null!;
        public DbSet<MisconceptionEvidence> MisconceptionEvidence { get; set; } = null!;
        public DbSet<MisconceptionStateTransition> MisconceptionStateTransitions { get; set; } = null!;

        // DbSets - THÊM MỚI + GIỮ CŨ
        public DbSet<EmailVerification> EmailVerifications { get; set; }

        public DbSet<User> Users { get; set; } = null!;
        public DbSet<Category> Categories { get; set; } = null!;
        public DbSet<Question> Questions { get; set; } = null!;
        public DbSet<Room> Rooms { get; set; } = null!;
        public DbSet<RoomPlayer> RoomPlayers { get; set; } = null!;  // <-- THÊM
        public DbSet<QuizSet> QuizSets { get; set; } = null!;        // <-- THÊM
        public DbSet<PlayerAnswer> PlayerAnswers { get; set; } = null!;
        public DbSet<Result> Results { get; set; } = null!;
        public DbSet<PasswordResetToken> PasswordResetTokens { get; set; } = null!;
public DbSet<UserReviewState> UserReviewStates { get; set; } = null!;
public DbSet<SrsIdempotencyRecord> SrsIdempotencyRecords { get; set; } = null!;



        // Room match lifecycle (gameplay persistence)
        public DbSet<RoomMatch> RoomMatches { get; set; } = null!;
        public DbSet<RoomQuestion> RoomQuestions { get; set; } = null!;

        // Quick Match
        public DbSet<QuickMatchMatch> QuickMatchMatches { get; set; } = null!;
        public DbSet<QuickMatchMatchQuestion> QuickMatchMatchQuestions { get; set; } = null!;
        public DbSet<QuickMatchAnswer> QuickMatchAnswers { get; set; } = null!;
        public DbSet<UserQuestionHistory> UserQuestionHistories { get; set; } = null!;

        // Solo study + AI Battle analytics persistence (Phase 1)
        public DbSet<StudySession> StudySessions { get; set; } = null!;
        public DbSet<StudyAnswer> StudyAnswers { get; set; } = null!;
        public DbSet<AiBattle> AiBattles { get; set; } = null!;
        public DbSet<AiBattleAnswer> AiBattleAnswers { get; set; } = null!;

        // Phase 2A: unified append-only learning event stream.
        public DbSet<LearningEvent> LearningEvents { get; set; } = null!;

        // Phase 2B: knowledge taxonomy + mastery foundation.
        public DbSet<SubTopic> SubTopics { get; set; } = null!;
        public DbSet<Concept> Concepts { get; set; } = null!;
        public DbSet<KnowledgePoint> KnowledgePoints { get; set; } = null!;
        public DbSet<QuestionConcept> QuestionConcepts { get; set; } = null!;
        public DbSet<UserConceptMastery> UserConceptMasteries { get; set; } = null!;

        // Phase 2D: append-only recommendation exposure log.
        public DbSet<RecommendationImpression> RecommendationImpressions { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            MisconceptionModelConfiguration.Configure(modelBuilder);
            modelBuilder.Entity<Question>().Property(q => q.CalibrationVersion).IsConcurrencyToken();
            modelBuilder.Entity<LearningEvent>().ToTable(t =>
                t.HasCheckConstraint("CK_LearningEvents_SessionSequence", "[SessionSequence] IS NULL OR [SessionSequence] > 0"));
            modelBuilder.Entity<StudyAnswer>().ToTable(t =>
                t.HasCheckConstraint("CK_StudyAnswers_SessionSequence", "[SessionSequence] IS NULL OR [SessionSequence] > 0"));
            modelBuilder.Entity<LearningEvent>().HasIndex(e => new { e.SessionId, e.SessionSequence }).IsUnique()
                .HasFilter("[SessionSequence] IS NOT NULL");
            modelBuilder.Entity<StudyAnswer>().HasIndex(e => new { e.SessionId, e.SessionSequence }).IsUnique()
                .HasFilter("[SessionSequence] IS NOT NULL");
            // This independent FK index exists in AddStudySessionAndAiBattleTables.
            // Keep it explicit: the new composite index would otherwise make EF's
            // convention remove it from the model while the migration chain retains it.
            modelBuilder.Entity<StudyAnswer>().HasIndex(e => e.SessionId);
            modelBuilder.Entity<UserLearningProgress>(entity =>
            {
                entity.ToTable("UserLearningProgress");
                entity.HasKey(x => x.UserId);
                entity.Property(x => x.UserId).ValueGeneratedNever();
                entity.Property(x => x.Version).IsConcurrencyToken();
                entity.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            });
            modelBuilder.Entity<UserReviewState>().HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);

modelBuilder.Entity<UserReviewState>(entity =>
{
    entity.ToTable("UserReviewStates", table => table.HasCheckConstraint("CK_UserReviewStates_Scheduling",
        "[RepetitionCount] BETWEEN 0 AND 2147483646 AND [LapseCount] BETWEEN 0 AND 2147483646 AND " +
        "[IntervalDays] BETWEEN 0 AND 3652058 AND [EaseFactor] BETWEEN 1.30 AND 99.99 AND ([RepetitionCount]=0 OR [IntervalDays]>0)"));
    entity.HasKey(x => x.Id);

    entity.HasIndex(x => new
    {
        x.UserId,
        x.QuestionId
    }).IsUnique();

    entity.HasIndex(x => new
    {
        x.UserId,
        x.NextReviewAt
    });

    entity.Property(x => x.EaseFactor)
        .HasPrecision(4, 2);

    entity.Property(x => x.RowVersion)
        .IsRowVersion();

    entity.HasOne(x => x.Question)
        .WithMany(q => q.UserReviewStates)
        .HasForeignKey(x => x.QuestionId)
        .OnDelete(DeleteBehavior.Restrict);
});

modelBuilder.Entity<SrsIdempotencyRecord>(entity =>
{
    entity.HasKey(x => x.Id);

    entity.HasIndex(x => new
    {
        x.UserId,
        x.Endpoint,
        x.Key
    }).IsUnique();

    entity.Property(x => x.PayloadHash)
        .HasMaxLength(64);

    entity.Property(x => x.ResponseJson)
        .IsRequired();
});



            // 1. Cấu hình Index và Unique
            modelBuilder.Entity<Room>()
                .HasIndex(r => r.RoomCode)
                .IsUnique();

            modelBuilder.Entity<User>()
                .HasIndex(u => u.Email)
                .IsUnique();

            modelBuilder.Entity<PasswordResetToken>()
                .HasIndex(t => t.Token)
                .IsUnique();

            // 2. Quan hệ Host - Room
            modelBuilder.Entity<Room>()
                .HasOne(r => r.Host)
                .WithMany(u => u.HostedRooms)
                .HasForeignKey(r => r.HostId)
                .OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<Room>()

       .HasOne(r => r.QuizSet)
       .WithMany(q => q.Rooms)
       .HasForeignKey(r => r.QuizSetId)
       .OnDelete(DeleteBehavior.Restrict); // 🔥 QUAN TRỌNG

            // QuizSetId1 was created by the original 20260501025417 migration
            // when QuizSet.Rooms was left unpaired. Preserve its nullable column,
            // index, FK and any existing values; it is not the gameplay relationship.
            // Explicit mapping prevents EF from inventing a conflicting shadow FK.
            modelBuilder.Entity<Room>().Property<int?>("QuizSetId1");
            modelBuilder.Entity<Room>().HasIndex("QuizSetId1");
            modelBuilder.Entity<Room>()
                .HasOne<QuizSet>()
                .WithMany()
                .HasForeignKey("QuizSetId1")
                .OnDelete(DeleteBehavior.ClientSetNull);
           
            // 4. Quan hệ RoomPlayer (Bảng trung gian)
            modelBuilder.Entity<RoomPlayer>()
                .HasOne(rp => rp.Room)
                .WithMany(r => r.Players)
                .HasForeignKey(rp => rp.RoomId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<RoomPlayer>()
                .HasOne(rp => rp.User)
                .WithMany(u => u.RoomPlayers) // Đã sửa: trỏ đúng vào List<RoomPlayer> trong User
                .HasForeignKey(rp => rp.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            // 5. Quan hệ PlayerAnswer
            modelBuilder.Entity<PlayerAnswer>()
                .HasOne(pa => pa.User)
                .WithMany(u => u.PlayerAnswers)
                .HasForeignKey(pa => pa.UserId)
                .OnDelete(DeleteBehavior.NoAction);

            modelBuilder.Entity<PlayerAnswer>()
                .HasOne(pa => pa.Question)
                .WithMany(q => q.PlayerAnswers)
                .HasForeignKey(pa => pa.QuestionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<PlayerAnswer>()
                .HasOne(pa => pa.Room)
                .WithMany(r => r.PlayerAnswers)
                .HasForeignKey(pa => pa.RoomId)
                .OnDelete(DeleteBehavior.Cascade);

            // 5b. Room match lifecycle
            modelBuilder.Entity<RoomPlayer>()
                .HasIndex(rp => new { rp.RoomId, rp.UserId })
                .IsUnique();

            modelBuilder.Entity<RoomMatch>()
                .HasIndex(m => new { m.RoomId, m.Status });
            // SQL Server filtered unique index; a room may have many historical
            // matches but at most one Active match at a time.
            modelBuilder.Entity<RoomMatch>()
                .HasIndex(m => m.RoomId)
                .IsUnique()
                .HasFilter("[Status] = 'Active'")
                .HasDatabaseName("UX_RoomMatch_ActivePerRoom");

            modelBuilder.Entity<RoomMatch>()
                .HasOne(m => m.Room)
                .WithMany(r => r.Matches)
                .HasForeignKey(m => m.RoomId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<RoomQuestion>()
                .HasIndex(q => new { q.MatchId, q.QuestionIndex })
                .IsUnique();
            modelBuilder.Entity<RoomQuestion>()
                .HasIndex(q => new { q.MatchId, q.QuestionId })
                .IsUnique();

            modelBuilder.Entity<RoomQuestion>()
                .HasOne(q => q.Match)
                .WithMany(m => m.Questions)
                .HasForeignKey(q => q.MatchId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<RoomQuestion>()
                .HasOne(q => q.Question)
                .WithMany()
                .HasForeignKey(q => q.QuestionId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<PlayerAnswer>()
                .HasIndex(pa => new { pa.RoomId, pa.QuestionId });
            modelBuilder.Entity<PlayerAnswer>()
                .HasIndex(pa => new { pa.MatchId, pa.UserId });
            // Filtered unique answer: one answer/timeout row per player per
            // match question. Legacy rows with NULL MatchId are ignored.
            modelBuilder.Entity<PlayerAnswer>()
                .HasIndex(pa => new { pa.MatchId, pa.UserId, pa.QuestionId })
                .IsUnique()
                .HasFilter("[MatchId] IS NOT NULL")
                .HasDatabaseName("UX_PlayerAnswer_Match_User_Question");

            modelBuilder.Entity<PlayerAnswer>()
                .HasOne(pa => pa.Match)
                .WithMany()
                .HasForeignKey(pa => pa.MatchId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<Result>()
                .HasIndex(r => new { r.MatchId, r.UserId })
                .IsUnique()
                .HasFilter("[MatchId] IS NOT NULL")
                .HasDatabaseName("UX_Result_Match_User");

            modelBuilder.Entity<Result>()
                .HasOne(r => r.Match)
                .WithMany(m => m.Results)
                .HasForeignKey(r => r.MatchId)
                .OnDelete(DeleteBehavior.Restrict);

            // 6. Quan hệ Result
            modelBuilder.Entity<Result>()
                .HasOne(res => res.User)
                .WithMany(u => u.Results)
                .HasForeignKey(res => res.UserId)
                .OnDelete(DeleteBehavior.NoAction);

            modelBuilder.Entity<Result>()
                .HasOne(res => res.Room)
                .WithMany(r => r.Results)
                .HasForeignKey(res => res.RoomId)
                .OnDelete(DeleteBehavior.Cascade);

            // 7. Quan hệ Question
            modelBuilder.Entity<Question>()
                .HasOne(q => q.QuizSet)
                .WithMany(qs => qs.Questions)
                .HasForeignKey(q => q.QuizSetId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<Question>()
                .HasOne(q => q.Category)
                .WithMany(c => c.Questions)
                .HasForeignKey(q => q.CategoryId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Question>()
                .HasOne(q => q.Creator)
                .WithMany(u => u.CreatedQuestions)
                .HasForeignKey(q => q.CreatorId)
                .OnDelete(DeleteBehavior.NoAction);

            // 8. Quan hệ PasswordResetToken
            modelBuilder.Entity<PasswordResetToken>()
                .HasOne(prt => prt.User)
                .WithMany(u => u.PasswordResetTokens) // Đã sửa: trỏ đúng vào List trong User
                .HasForeignKey(prt => prt.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // ── Quick Match entities ──────────────────────────────────────

            // QuickMatchMatch — composite unique on MatchId + QuestionOrder
            modelBuilder.Entity<QuickMatchMatchQuestion>()
                .HasIndex(mq => new { mq.MatchId, mq.QuestionOrder })
                .IsUnique();

            // QuickMatchAnswer — unique on (MatchId, UserId, MatchQuestionId)
            modelBuilder.Entity<QuickMatchAnswer>()
                .HasIndex(a => new { a.MatchId, a.UserId, a.MatchQuestionId })
                .IsUnique();

            // UserQuestionHistory — composite primary key (UserId, QuestionId)
            modelBuilder.Entity<UserQuestionHistory>()
                .HasKey(qh => new { qh.UserId, qh.QuestionId });

            // QuickMatchMatch → PlayerA (User)
            modelBuilder.Entity<QuickMatchMatch>()
                .HasOne(m => m.PlayerA)
                .WithMany(u => u.QuickMatchMatchesAsPlayerA)
                .HasForeignKey(m => m.PlayerAId)
                .OnDelete(DeleteBehavior.Restrict);

            // QuickMatchMatch → PlayerB (User)
            modelBuilder.Entity<QuickMatchMatch>()
                .HasOne(m => m.PlayerB)
                .WithMany(u => u.QuickMatchMatchesAsPlayerB)
                .HasForeignKey(m => m.PlayerBId)
                .OnDelete(DeleteBehavior.Restrict);

            // QuickMatchMatch → Topic (Category)
            modelBuilder.Entity<QuickMatchMatch>()
                .HasOne(m => m.Topic)
                .WithMany(c => c.QuickMatchMatches)
                .HasForeignKey(m => m.TopicId)
                .OnDelete(DeleteBehavior.Restrict);

            // QuickMatchMatchQuestion → Match
            modelBuilder.Entity<QuickMatchMatchQuestion>()
                .HasOne(mq => mq.Match)
                .WithMany(m => m.MatchQuestions)
                .HasForeignKey(mq => mq.MatchId)
                .OnDelete(DeleteBehavior.Cascade);

            // QuickMatchMatchQuestion → Question
            modelBuilder.Entity<QuickMatchMatchQuestion>()
                .HasOne(mq => mq.Question)
                .WithMany(q => q.QuickMatchMatchQuestions)
                .HasForeignKey(mq => mq.QuestionId)
                .OnDelete(DeleteBehavior.Restrict);

            // QuickMatchAnswer → Match
            modelBuilder.Entity<QuickMatchAnswer>()
                .HasOne(a => a.Match)
                .WithMany(m => m.Answers)
                .HasForeignKey(a => a.MatchId)
                .OnDelete(DeleteBehavior.Restrict);

            // QuickMatchAnswer → MatchQuestion
            modelBuilder.Entity<QuickMatchAnswer>()
                .HasOne(a => a.MatchQuestion)
                .WithMany()
                .HasForeignKey(a => a.MatchQuestionId)
                .OnDelete(DeleteBehavior.Cascade);

            // QuickMatchAnswer → User
            modelBuilder.Entity<QuickMatchAnswer>()
                .HasOne(a => a.User)
                .WithMany(u => u.QuickMatchAnswers)
                .HasForeignKey(a => a.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            // UserQuestionHistory → User
            modelBuilder.Entity<UserQuestionHistory>()
                .HasOne(qh => qh.User)
                .WithMany(u => u.QuestionHistory)
                .HasForeignKey(qh => qh.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            // UserQuestionHistory → Question
            modelBuilder.Entity<UserQuestionHistory>()
                .HasOne(qh => qh.Question)
                .WithMany(q => q.QuestionHistory)
                .HasForeignKey(qh => qh.QuestionId)
                .OnDelete(DeleteBehavior.Restrict);

            // ── StudySession / StudyAnswer / AiBattle analytics persistence (Phase 1) ──

            // StudySession.ClientKey — unique (idempotent finish POST, no double-count on retry)
            modelBuilder.Entity<StudySession>()
                .HasIndex(s => s.ClientKey)
                .IsUnique();

            // StudySession per-user range + topic queries
            modelBuilder.Entity<StudySession>()
                .HasIndex(s => new { s.UserId, s.StartedAt });
            modelBuilder.Entity<StudySession>()
                .HasIndex(s => new { s.UserId, s.CategoryId, s.StartedAt });

            // StudySession → User (analytics history must survive; never cascade)
            modelBuilder.Entity<StudySession>()
                .HasOne(s => s.User)
                .WithMany()
                .HasForeignKey(s => s.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            // StudySession → QuizSet (keep the session, null the ref on set delete)
            modelBuilder.Entity<StudySession>()
                .HasOne(s => s.QuizSet)
                .WithMany()
                .HasForeignKey(s => s.QuizSetId)
                .OnDelete(DeleteBehavior.SetNull);

            // StudySession → Category (never cascade-delete analytics on category delete)
            modelBuilder.Entity<StudySession>()
                .HasOne(s => s.Category)
                .WithMany()
                .HasForeignKey(s => s.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);

            // StudyAnswer → Session (child answers cascade from their parent session)
            modelBuilder.Entity<StudyAnswer>()
                .HasOne(a => a.Session)
                .WithMany(s => s.Answers)
                .HasForeignKey(a => a.SessionId)
                .OnDelete(DeleteBehavior.Cascade);

            // StudyAnswer → Question (never cascade-delete analytics on question delete)
            modelBuilder.Entity<StudyAnswer>()
                .HasOne(a => a.Question)
                .WithMany()
                .HasForeignKey(a => a.QuestionId)
                .OnDelete(DeleteBehavior.Restrict);

            // AiBattle → User (analytics history must survive; never cascade)
            modelBuilder.Entity<AiBattle>()
                .HasOne(b => b.User)
                .WithMany()
                .HasForeignKey(b => b.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            // AiBattle → QuizSet (keep the battle, null the ref on set delete)
            modelBuilder.Entity<AiBattle>()
                .HasOne(b => b.QuizSet)
                .WithMany()
                .HasForeignKey(b => b.QuizSetId)
                .OnDelete(DeleteBehavior.SetNull);

            // AiBattle → Category (never cascade-delete analytics on category delete)
            modelBuilder.Entity<AiBattle>()
                .HasOne(b => b.Category)
                .WithMany()
                .HasForeignKey(b => b.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);

            // AiBattleAnswer → Battle (child answers cascade from their parent battle)
            modelBuilder.Entity<AiBattleAnswer>()
                .HasOne(a => a.Battle)
                .WithMany(b => b.Answers)
                .HasForeignKey(a => a.BattleId)
                .OnDelete(DeleteBehavior.Cascade);

            // AiBattle per-user recency queries
            modelBuilder.Entity<AiBattle>()
                .HasIndex(b => new { b.UserId, b.FinishedAt });

            // ── Phase 2A: LearningEvent (unified append-only event stream) ──

            // 1:1 grain with the sibling StudyAnswer inside one session commit.
            modelBuilder.Entity<LearningEvent>()
                .HasIndex(e => new { e.SessionId, e.QuestionId, e.AttemptNo })
                .IsUnique();

            // Final audit: makes the server-sequenced AttemptNo race-safe.
            // Concurrent finishes read the same MAX(AttemptNo); without this index
            // both would insert the same number silently. With it, the loser gets
            // a constraint violation and the service recomputes (bounded retry).
            modelBuilder.Entity<LearningEvent>()
                .HasIndex(e => new { e.UserId, e.QuestionId, e.Mode, e.AttemptNo })
                .IsUnique();

            // Future analytics access paths: recency, per-question history, per-mode history.
            modelBuilder.Entity<LearningEvent>()
                .HasIndex(e => new { e.UserId, e.AnsweredAt });
            modelBuilder.Entity<LearningEvent>()
                .HasIndex(e => new { e.UserId, e.QuestionId, e.Mode });
            modelBuilder.Entity<LearningEvent>()
                .HasIndex(e => new { e.QuestionId, e.AnsweredAt });

            // Analytics history must survive; never cascade-delete events.
            modelBuilder.Entity<LearningEvent>()
                .HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<LearningEvent>()
                .HasOne(e => e.Question)
                .WithMany()
                .HasForeignKey(e => e.QuestionId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<LearningEvent>()
                .HasOne(e => e.Session)
                .WithMany()
                .HasForeignKey(e => e.SessionId)
                .OnDelete(DeleteBehavior.Restrict);

            // ── Phase 2B: knowledge taxonomy (Category → SubTopic → Concept → KnowledgePoint) ──

            // Names are unique per parent (case-insensitivity follows the DB collation).
            modelBuilder.Entity<SubTopic>()
                .HasIndex(s => new { s.CategoryId, s.Name })
                .IsUnique();
            modelBuilder.Entity<Concept>()
                .HasIndex(c => new { c.SubTopicId, c.Name })
                .IsUnique();
            modelBuilder.Entity<KnowledgePoint>()
                .HasIndex(k => new { k.ConceptId, k.Name })
                .IsUnique();

            // Strict hierarchy, required parents. Restrict (never cascade): deleting
            // taxonomy must never silently wipe concepts, mappings, or mastery rows.
            modelBuilder.Entity<SubTopic>()
                .HasOne(s => s.Category)
                .WithMany(c => c.SubTopics)
                .HasForeignKey(s => s.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<Concept>()
                .HasOne(c => c.SubTopic)
                .WithMany(s => s.Concepts)
                .HasForeignKey(c => c.SubTopicId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<KnowledgePoint>()
                .HasOne(k => k.Concept)
                .WithMany(c => c.KnowledgePoints)
                .HasForeignKey(k => k.ConceptId)
                .OnDelete(DeleteBehavior.Restrict);

            // ── Phase 2B: Question ↔ Concept link ──

            modelBuilder.Entity<QuestionConcept>()
                .HasIndex(qc => new { qc.QuestionId, qc.ConceptId })
                .IsUnique();
            modelBuilder.Entity<QuestionConcept>()
                .HasIndex(qc => qc.ConceptId);

            // Join rows are links, not history: they follow their endpoints.
            modelBuilder.Entity<QuestionConcept>()
                .HasOne(qc => qc.Question)
                .WithMany(q => q.QuestionConcepts)
                .HasForeignKey(qc => qc.QuestionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<QuestionConcept>()
                .HasOne(qc => qc.Concept)
                .WithMany(c => c.QuestionConcepts)
                .HasForeignKey(qc => qc.ConceptId)
                .OnDelete(DeleteBehavior.Cascade);

            // ── Phase 2B: user concept mastery (derived, rebuildable) ──

            modelBuilder.Entity<UserConceptMastery>()
                .HasIndex(m => new { m.UserId, m.ConceptId })
                .IsUnique();
            modelBuilder.Entity<UserConceptMastery>()
                .HasIndex(m => new { m.UserId, m.UpdatedAt });

            // Mastery is derived history: never cascade-delete it.
            modelBuilder.Entity<UserConceptMastery>()
                .HasOne(m => m.User)
                .WithMany()
                .HasForeignKey(m => m.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<UserConceptMastery>()
                .HasOne(m => m.Concept)
                .WithMany()
                .HasForeignKey(m => m.ConceptId)
                .OnDelete(DeleteBehavior.Restrict);

            // ── Phase 2D: recommendation impression (append-only exposure log) ──

            // Only the recency-ordered read path matters; JSON payloads need no relational index.
            modelBuilder.Entity<RecommendationImpression>()
                .HasIndex(i => new { i.UserId, i.CreatedAt });
            modelBuilder.Entity<RecommendationImpression>()
                .HasIndex(i => i.CreatedAt);

            // Exposure history must survive; never cascade-delete impressions.
            // No update/delete code paths exist for this entity by design.
            modelBuilder.Entity<RecommendationImpression>()
                .HasOne(i => i.User)
                .WithMany()
                .HasForeignKey(i => i.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
