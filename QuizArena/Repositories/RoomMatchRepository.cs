using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Repositories
{
    public class RoomMatchRepository : IRoomMatchRepository
    {
        private readonly AppDbContext _context;

        public RoomMatchRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<Room?> GetRoomWithPlayersAsync(int roomId)
        {
            return await _context.Rooms
                .Include(r => r.Host)
                .Include(r => r.QuizSet)
                .Include(r => r.Players).ThenInclude(p => p.User)
                .FirstOrDefaultAsync(r => r.Id == roomId);
        }

        public async Task<Room?> GetRoomByCodeWithPlayersAsync(string roomCode)
        {
            return await _context.Rooms
                .Include(r => r.Host)
                .Include(r => r.QuizSet)
                .Include(r => r.Players).ThenInclude(p => p.User)
                .FirstOrDefaultAsync(r => r.RoomCode == roomCode);
        }

        public async Task<List<Question>> GetApprovedQuestionsAsync(int quizSetId)
        {
            return await _context.Questions
                .AsNoTracking()
                .Where(q => q.QuizSetId == quizSetId && q.IsApproved)
                .Include(q => q.Options)
                .OrderBy(q => q.Id)
                .ToListAsync();
        }

        public async Task<RoomMatch> StartMatchAsync(Room room, IReadOnlyList<Question> questions, int timePerQuestion, DateTime startedAt)
        {
            var match = new RoomMatch
            {
                Id = Guid.NewGuid(),
                RoomId = room.Id,
                QuizSetId = room.QuizSetId,
                Status = "Active",
                StartedAt = startedAt,
                QuestionCount = questions.Count,
                TimePerQuestion = timePerQuestion,
                CreatedAt = startedAt
            };

            for (var i = 0; i < questions.Count; i++)
            {
                var question = questions[i];
                match.Questions.Add(new RoomQuestion
                {
                    MatchId = match.Id,
                    QuestionId = question.Id,
                    QuestionIndex = i,
                    QuestionText = question.QuestionText,
                    ImageUrl = question.ImageUrl,
                    QuestionType = question.QuestionType,
                    Difficulty = question.Difficulty,
                    ExplanationText = question.ExplanationText,
                    OptionsJson = RoomQuestionSnapshot.Serialize(question.Options)
                });
            }

            room.Status = "Playing";
            room.StartedAt = startedAt;
            room.EndedAt = null;
            room.CurrentQuestionIndex = 0;

            foreach (var player in room.Players)
            {
                player.Score = 0;
                player.FiftyFiftyUsed = false;
                player.FiftyFiftyQuestionId = null;
                player.FiftyFiftyEliminatedKeys = null;
                player.DoublePointsUsed = false;
                player.DoublePointsTargetQuestionId = null;
                player.DoublePointsActivatedAt = null;
                player.ConnectionStatus = "Online";
                player.DisconnectedAt = null;
            }

            _context.RoomMatches.Add(match);

            await ExecuteInTransactionAsync(async () =>
            {
                await _context.SaveChangesAsync();
            });

            return match;
        }

        public async Task<RoomMatch?> GetActiveMatchAsync(int roomId)
        {
            return await _context.RoomMatches
                .FirstOrDefaultAsync(m => m.RoomId == roomId && m.Status == "Active");
        }

        public async Task<List<RoomQuestion>> GetFrozenQuestionsForMatchAsync(Guid matchId)
        {
            return await _context.RoomQuestions
                .Where(q => q.MatchId == matchId)
                .OrderBy(q => q.QuestionIndex)
                .ToListAsync();
        }

        public async Task<RoomMatch?> GetLatestMatchAsync(int roomId)
        {
            return await _context.RoomMatches
                .Where(m => m.RoomId == roomId)
                .OrderByDescending(m => m.StartedAt)
                .ThenByDescending(m => m.CreatedAt)
                .FirstOrDefaultAsync();
        }

        public async Task<RoomMatch?> GetMatchByIdAsync(Guid matchId)
        {
            return await _context.RoomMatches
                .AsNoTracking()
                .FirstOrDefaultAsync(m => m.Id == matchId);
        }

        public async Task<List<int>> GetPlayerUserIdsAsync(int roomId)
        {
            return await _context.RoomPlayers
                .AsNoTracking()
                .Where(p => p.RoomId == roomId)
                .Select(p => p.UserId)
                .ToListAsync();
        }

        public async Task<List<PlayerAnswer>> GetAnswersAsync(Guid matchId, int? userId = null)
        {
            var query = _context.PlayerAnswers.Where(a => a.MatchId == matchId);
            if (userId.HasValue)
            {
                query = query.Where(a => a.UserId == userId.Value);
            }
            return await query.OrderBy(a => a.QuestionIndex).ThenBy(a => a.Id).ToListAsync();
        }

        public async Task<PlayerAnswer?> GetAnswerAsync(Guid matchId, int userId, int questionId)
        {
            return await _context.PlayerAnswers
                .FirstOrDefaultAsync(a => a.MatchId == matchId && a.UserId == userId && a.QuestionId == questionId);
        }

        public async Task AddAnswerAsync(int roomId, int userId, PlayerAnswer answer, int pointsToAdd)
        {
            _context.PlayerAnswers.Add(answer);

            var player = await _context.RoomPlayers
                .FirstOrDefaultAsync(p => p.RoomId == roomId && p.UserId == userId);
            if (player != null)
            {
                player.Score += pointsToAdd;
            }

            await ExecuteInTransactionAsync(async () =>
            {
                await _context.SaveChangesAsync();
            });
        }

        public async Task AddTimeoutAnswersAsync(int roomId, Guid matchId, int questionId, int questionIndex, IReadOnlyCollection<int> userIds, DateTime answeredAt)
        {
            if (userIds.Count == 0) return;

            var existing = await _context.PlayerAnswers
                .Where(a => a.MatchId == matchId && a.QuestionId == questionId)
                .Select(a => a.UserId)
                .ToListAsync();

            var missing = userIds.Distinct().Except(existing).ToList();
            if (missing.Count == 0) return;

            foreach (var userId in missing)
            {
                _context.PlayerAnswers.Add(new PlayerAnswer
                {
                    RoomId = roomId,
                    MatchId = matchId,
                    UserId = userId,
                    QuestionId = questionId,
                    QuestionIndex = questionIndex,
                    ChosenOptionKey = string.Empty,
                    ChosenOptionKeys = null,
                    IsCorrect = false,
                    AnswerStatus = "Timeout",
                    PointsAwarded = 0,
                    ResponseTimeMs = 0,
                    AnsweredAt = answeredAt
                });
            }

            await ExecuteInTransactionAsync(async () =>
            {
                await _context.SaveChangesAsync();
            });
        }

        public async Task UpdateRoomQuestionIndexAsync(int roomId, int index)
        {
            var room = await _context.Rooms.FindAsync(roomId);
            if (room == null) return;
            room.CurrentQuestionIndex = index;
            await _context.SaveChangesAsync();
        }

        public async Task<PowerUpPersistResult> TryApplyFiftyFiftyAsync(int roomId, int userId, int questionId, string eliminatedKeys)
        {
            var player = await _context.RoomPlayers
                .FirstOrDefaultAsync(p => p.RoomId == roomId && p.UserId == userId)
                ?? throw new Exceptions.UnauthorizedException("Bạn không trong phòng.");

            if (player.FiftyFiftyUsed)
            {
                return new PowerUpPersistResult(false, true, player.FiftyFiftyEliminatedKeys, null);
            }

            player.FiftyFiftyUsed = true;
            player.FiftyFiftyQuestionId = questionId;
            player.FiftyFiftyEliminatedKeys = eliminatedKeys;

            await ExecuteInTransactionAsync(async () =>
            {
                await _context.SaveChangesAsync();
            });

            return new PowerUpPersistResult(true, false, eliminatedKeys, null);
        }

        public async Task<PowerUpPersistResult> TryApplyDoublePointsAsync(int roomId, int userId, int? targetQuestionId, DateTime activatedAt)
        {
            var player = await _context.RoomPlayers
                .FirstOrDefaultAsync(p => p.RoomId == roomId && p.UserId == userId)
                ?? throw new Exceptions.UnauthorizedException("Bạn không trong phòng.");

            if (player.DoublePointsUsed)
            {
                return new PowerUpPersistResult(false, true, null, player.DoublePointsTargetQuestionId);
            }

            player.DoublePointsUsed = true;
            player.DoublePointsTargetQuestionId = targetQuestionId;
            player.DoublePointsActivatedAt = activatedAt;

            await ExecuteInTransactionAsync(async () =>
            {
                await _context.SaveChangesAsync();
            });

            return new PowerUpPersistResult(true, false, null, targetQuestionId);
        }

        public async Task<RoomPlayer?> GetRoomPlayerAsync(int roomId, int userId)
        {
            return await _context.RoomPlayers
                .FirstOrDefaultAsync(p => p.RoomId == roomId && p.UserId == userId);
        }

        public async Task FinishMatchAsync(Guid matchId, int roomId, IReadOnlyList<FinalPlayerResult> results, DateTime finishedAt)
        {
            await ExecuteInTransactionAsync(async () =>
            {
                var match = await _context.RoomMatches.FirstOrDefaultAsync(m => m.Id == matchId);
                if (match == null) return;
                if (match.Status == "Finished") return;

                var room = await _context.Rooms.FirstOrDefaultAsync(r => r.Id == roomId);

                match.Status = "Finished";
                match.EndedAt = finishedAt;
                match.AbortedAt = null;
                match.AbortReason = null;

                if (room != null)
                {
                    room.Status = "Finished";
                    room.EndedAt = finishedAt;
                }

                var existingUserIds = await _context.Results
                    .Where(r => r.MatchId == matchId)
                    .Select(r => r.UserId)
                    .ToListAsync();

                foreach (var result in results)
                {
                    if (existingUserIds.Contains(result.UserId)) continue;

                    _context.Results.Add(new Result
                    {
                        RoomId = roomId,
                        MatchId = matchId,
                        UserId = result.UserId,
                        TotalScore = result.TotalScore,
                        FinalRank = result.FinalRank,
                        AccuracyRate = result.AccuracyRate,
                        FinishedAt = finishedAt
                    });

                    var user = await _context.Users.FindAsync(result.UserId);
                    if (user != null)
                    {
                        user.MatchesPlayed += 1;
                        if (result.FinalRank == 1) user.Wins += 1;
                    }
                }

                await _context.SaveChangesAsync();
            });
        }

        public async Task<List<Result>> GetResultsForMatchAsync(Guid matchId)
        {
            return await _context.Results
                .Include(r => r.User)
                .Where(r => r.MatchId == matchId)
                .OrderBy(r => r.FinalRank)
                .ToListAsync();
        }

        public async Task<List<Result>> GetLatestResultsAsync(int roomId)
        {
            var latest = await GetLatestMatchAsync(roomId);
            if (latest == null)
            {
                return await _context.Results
                    .Include(r => r.User)
                    .Where(r => r.RoomId == roomId)
                    .OrderByDescending(r => r.FinishedAt)
                    .ToListAsync();
            }
            return await GetResultsForMatchAsync(latest.Id);
        }

        public async Task<int> AbortActiveMatchesAsync(string reason, DateTime abortedAt)
        {
            var active = await _context.RoomMatches
                .Where(m => m.Status == "Active")
                .ToListAsync();
            if (active.Count == 0) return 0;

            await ExecuteInTransactionAsync(async () =>
            {
                foreach (var match in active)
                {
                    match.Status = "Aborted";
                    match.AbortedAt = abortedAt;
                    match.AbortReason = reason;

                    var room = await _context.Rooms.FindAsync(match.RoomId);
                    if (room != null && room.Status == "Playing")
                    {
                        room.Status = "Aborted";
                        room.EndedAt = abortedAt;
                    }
                }
                await _context.SaveChangesAsync();
            });

            return active.Count;
        }

        public async Task<int> AbortOrphanPlayingRoomsAsync(DateTime abortedAt)
        {
            // Rooms left in Playing without an Active match are legacy/stale
            // after a restart. They must never be resumed or joined.
            var orphaned = await _context.Rooms
                .Where(r => r.Status == "Playing")
                .ToListAsync();

            if (orphaned.Count == 0) return 0;

            foreach (var room in orphaned)
            {
                room.Status = "Aborted";
                room.EndedAt ??= abortedAt;
            }

            await _context.SaveChangesAsync();
            return orphaned.Count;
        }

        public async Task AbortMatchAsync(Guid matchId, string reason, DateTime abortedAt)
        {
            var match = await _context.RoomMatches.FirstOrDefaultAsync(m => m.Id == matchId);
            if (match == null || match.Status != "Active") return;

            match.Status = "Aborted";
            match.AbortedAt = abortedAt;
            match.AbortReason = reason;

            var room = await _context.Rooms.FindAsync(match.RoomId);
            if (room != null && room.Status == "Playing")
            {
                room.Status = "Aborted";
                room.EndedAt = abortedAt;
            }

            await ExecuteInTransactionAsync(async () =>
            {
                await _context.SaveChangesAsync();
            });
        }

        public async Task UpdateConnectionStatusAsync(int roomId, int userId, string status, DateTime? disconnectedAt)
        {
            var player = await _context.RoomPlayers
                .FirstOrDefaultAsync(p => p.RoomId == roomId && p.UserId == userId);
            if (player == null) return;

            player.ConnectionStatus = status;
            player.DisconnectedAt = disconnectedAt;
            await _context.SaveChangesAsync();
        }

        public async Task ResetRoomForLobbyAsync(int roomId)
        {
            var room = await _context.Rooms
                .Include(r => r.Players)
                .FirstOrDefaultAsync(r => r.Id == roomId);
            if (room == null) return;

            room.Status = "Waiting";
            room.StartedAt = null;
            room.EndedAt = null;
            room.CurrentQuestionIndex = 0;

            foreach (var player in room.Players)
            {
                player.Score = 0;
                player.IsReady = player.UserId == room.HostId;
                player.FiftyFiftyUsed = false;
                player.FiftyFiftyQuestionId = null;
                player.FiftyFiftyEliminatedKeys = null;
                player.DoublePointsUsed = false;
                player.DoublePointsTargetQuestionId = null;
                player.DoublePointsActivatedAt = null;
                player.ConnectionStatus = "Online";
                player.DisconnectedAt = null;
            }

            await _context.SaveChangesAsync();
        }

        private async Task ExecuteInTransactionAsync(Func<Task> action)
        {
            if (!_context.Database.IsRelational())
            {
                await action();
                return;
            }

            // Callers (match start) may already hold a user-lock transaction.
            // Join it instead of trying to start a nested transaction.
            if (_context.Database.CurrentTransaction != null)
            {
                await action();
                return;
            }

            await using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                await action();
                await transaction.CommitAsync();
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }
    }
}
