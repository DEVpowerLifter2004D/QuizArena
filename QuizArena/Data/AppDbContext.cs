using Microsoft.EntityFrameworkCore;
using QuizArena.Models;

namespace QuizArena.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        // DbSets - THÊM MỚI + GIỮ CŨ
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

            // Unique constraints
            modelBuilder.Entity<Room>()
                .HasIndex(r => r.RoomCode)
                .IsUnique();

            modelBuilder.Entity<User>()
                .HasIndex(u => u.Email)
                .IsUnique();

            modelBuilder.Entity<PasswordResetToken>()
                .HasIndex(t => t.Token)
                .IsUnique();

            // === XÓA HẾT RELATIONSHIP CŨ VỚI Player2 & Player2Id ===
            // XÓA HOÀN TOÀN 2 đoạn này:
            // .HasOne(r => r.Player2)...
            // .HasOne(r => r.Host)...

            // === THÊM RELATIONSHIP MỚI ===

            // Host
            modelBuilder.Entity<Room>()
                .HasOne(r => r.Host)
                .WithMany(u => u.HostedRooms)
                .HasForeignKey(r => r.HostId)
                .OnDelete(DeleteBehavior.Restrict);

            // QuizSet (optional)
            modelBuilder.Entity<Room>()
                .HasOne(r => r.QuizSet)
                .WithMany()  // QuizSet chưa có navigation back
                .HasForeignKey(r => r.QuizSetId)
                .OnDelete(DeleteBehavior.SetNull)
                .IsRequired(false);

            // RoomPlayers (many-to-many trung gian)
            modelBuilder.Entity<RoomPlayer>()
                .HasKey(rp => rp.Id);

            modelBuilder.Entity<RoomPlayer>()
                .HasOne(rp => rp.Room)
                .WithMany(r => r.Players)
                .HasForeignKey(rp => rp.RoomId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<RoomPlayer>()
                .HasOne(rp => rp.User)
                .WithMany()  // User chưa có navigation đến RoomPlayer
                .HasForeignKey(rp => rp.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            // Các relationship cũ giữ nguyên (Question, PlayerAnswer, Result, v.v.)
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

            modelBuilder.Entity<Question>()
                .HasOne(q => q.Category)
                .WithMany(c => c.Questions)
                .HasForeignKey(q => q.CategoryId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Question>()
                .HasOne(q => q.User)
                .WithMany(u => u.Questions)
                .HasForeignKey(q => q.UserId)
                .OnDelete(DeleteBehavior.NoAction);

            modelBuilder.Entity<PasswordResetToken>()
                .HasOne(prt => prt.User)
                .WithMany()
                .HasForeignKey(prt => prt.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}