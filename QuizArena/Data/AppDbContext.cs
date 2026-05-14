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
        }
    }
}