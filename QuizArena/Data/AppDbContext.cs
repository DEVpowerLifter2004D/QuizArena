using Microsoft.EntityFrameworkCore;
using QuizArena.Models;

namespace QuizArena.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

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

        // Quick Match
        public DbSet<QuickMatchMatch> QuickMatchMatches { get; set; } = null!;
        public DbSet<QuickMatchMatchQuestion> QuickMatchMatchQuestions { get; set; } = null!;
        public DbSet<QuickMatchAnswer> QuickMatchAnswers { get; set; } = null!;
        public DbSet<UserQuestionHistory> UserQuestionHistories { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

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
       .WithMany()
       .HasForeignKey(r => r.QuizSetId)
       .OnDelete(DeleteBehavior.Restrict); // 🔥 QUAN TRỌNG
           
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
        }
    }
}