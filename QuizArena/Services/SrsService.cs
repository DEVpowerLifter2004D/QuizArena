using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;
using Microsoft.EntityFrameworkCore;
using QuizArena.Data;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace QuizArena.Services
{
    /// <summary>
    /// SRS review service. Implements POST /api/srs/review plus the read-side
    /// business logic for GET /api/srs/due, state/{questionId}, history, statistics.
    ///
    /// Clean Architecture compliance:
    ///   - Injected via ISrsRepository only — never touches AppDbContext directly.
    ///   - All persistence goes through ISrsRepository (which owns the DbContext).
    ///   - No static in-memory dictionary as source of truth — idempotency is
    ///     durably stored in SrsIdempotencyRecords (survives restart).
    ///   - SemaphoreSlim is NOT used as the sole concurrency mechanism; the
    ///     unique index (UserId, QuestionId) + RowVersion optimistic concurrency
    ///     are the backstop for multi-instance safety.
    ///   - Transaction: UserReviewState + LearningEvent are atomic via one
    ///     SaveChangesAsync call (no nested transactions).
    ///
    /// All timestamps are UTC.
    /// </summary>
    public class SrsService : ISrsService
    {
        private readonly ISrsRepository _repository;
        private readonly IUserConceptMasteryService _mastery;
        private readonly AutoMapper.IMapper _mapper;
        private readonly IMisconceptionDiagnosisService? _diagnosisService;
        private readonly ILogger<SrsService> _logger;

        public SrsService(ISrsRepository repository, IMisconceptionDiagnosisService? diagnosisService = null,
            ILogger<SrsService>? logger = null, AutoMapper.IMapper? mapper = null)
        {
            _repository = repository;
            _mastery = new UserConceptMasteryService(repository);
            _mapper = mapper ?? new AutoMapper.MapperConfiguration(cfg => cfg.AddProfile<QuizArena.Mappers.SrsProfile>()).CreateMapper();
            _diagnosisService = diagnosisService;
            _logger = logger ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<SrsService>.Instance;
        }

        public async Task<SubmitSrsReviewResponse> ProcessReviewAsync(
            SubmitSrsReviewRequest request, int userId, string? idempotencyKey, CancellationToken cancellationToken = default)
        {
            if (request == null || request.QuestionId <= 0) throw new ValidException("A positive questionId is required.");
            SrsInput.Key(idempotencyKey);
            cancellationToken.ThrowIfCancellationRequested();
            var operationTime = DateTime.UtcNow;
            for (var attempt = 1; ; attempt++)
            {
                try
                {
                    return await ProcessReviewCoreAsync(request, userId, idempotencyKey, operationTime, cancellationToken);
                }
                catch (DbUpdateException ex) when (ex is DbUpdateConcurrencyException ||
                    SqlServerWriteConflicts.IsUniqueViolation(ex,
                        "IX_UserReviewStates_UserId_QuestionId",
                        "IX_LearningEvents_UserId_QuestionId_Mode_AttemptNo",
                        "IX_SrsIdempotencyRecords_UserId_Endpoint_Key",
                        "IX_UserConceptMasteries_UserId_ConceptId", "PK_UserLearningProgress"))
                {
                    // Failed SaveChanges rolled back the complete review. Reload both
                    // scheduler state and the durable receipt; never infer replay from SQL alone.
                    _repository.ClearTracking();
                    if (attempt >= SqlServerWriteConflicts.MaxCommitAttempts)
                    {
                        _logger.LogWarning(ex, "SRS commit conflict exhausted {Attempts} attempts for user {UserId}, question {QuestionId}",
                            attempt, userId, request.QuestionId);
                        throw new ConflictException("Concurrent review could not be committed. Please retry.");
                    }
                }
                catch { _repository.ClearTracking(); throw; }
            }
        }

        private async Task<SubmitSrsReviewResponse> ProcessReviewCoreAsync(
            SubmitSrsReviewRequest request, int userId, string? idempotencyKey, DateTime operationTime, CancellationToken cancellationToken = default)
        {
            // 1. Normalize + validate rating.
            var ratingNormalized = (request.Rating ?? string.Empty).Trim().ToUpperInvariant();
            int quality;
            try
            {
                quality = SM2Scheduler.RatingToQuality(ratingNormalized);
            }
            catch (KeyNotFoundException)
            {
                throw new ValidException("Rating must be one of: AGAIN, HARD, GOOD, EASY.");
            }

            // 3. Durable idempotency lookup (pre-check, before heavy work).
            string? payloadHash = null;
            const string endpoint = "POST /api/srs/review";
            if (!string.IsNullOrWhiteSpace(idempotencyKey))
            {
                payloadHash = ComputePayloadHash(new SubmitSrsReviewRequest { QuestionId = request.QuestionId, Rating = ratingNormalized });
                var existing = await _repository.GetIdempotencyRecordAsync(userId, endpoint, idempotencyKey, cancellationToken);
                if (existing != null)
                {
                    var replay = JsonSerializer.Deserialize<SubmitSrsReviewResponse>(existing.ResponseJson)
                        ?? throw new InvalidOperationException("Stored idempotency response is invalid.");
                    // Legacy responses contain BOTH fields of the original two-field request.
                    // They let legacy raw hashes retain semantic replay without rewriting receipts.
                    var legacySemanticMatch = existing.HashVersion == 0 && replay.Success && replay.Data != null &&
                        replay.Data.QuestionId == request.QuestionId &&
                        string.Equals(replay.Data.Rating?.Trim(), ratingNormalized, StringComparison.OrdinalIgnoreCase);
                    if (existing.PayloadHash != payloadHash && !legacySemanticMatch)
                        throw new ConflictException("This Idempotency-Key was already used with a different payload.");
                    return replay;
                }
            }

            // 2. Question eligibility: must exist and be approved.
            var question = await _repository.GetQuestionByIdAsync(request.QuestionId, cancellationToken);
            if (question == null)
                throw new NotFoundException(request.QuestionId.ToString(), "Question");

            if (!question.IsApproved)
                throw new NotFoundException($"Question {request.QuestionId} is not eligible for review.", "Question");

            // 4. Concurrency: read-compute-write cycle under DB backstop.
            //    Unique index (UserId, QuestionId) + RowVersion optimistic concurrency
            //    handle multi-instance races; no SemaphoreSlim as sole mechanism.
            var now = operationTime;
            var state = await _repository.GetByUserAndQuestionAsync(userId, request.QuestionId, cancellationToken);
            bool isNew = state == null;

            if (state == null)
            {
                state = new UserReviewState
                {
                    UserId = userId,
                    QuestionId = request.QuestionId,
                    RepetitionCount = 0,
                    IntervalDays = 0,
                    EaseFactor = 2.50m,
                    LapseCount = 0,
                    CreatedAt = now,
                    UpdatedAt = now,
                };
            }

            // 5. Run SM-2 scheduler.
            var decision = SrsSchedulingPolicy.Evaluate(isNew ? null : state, quality, now);
            var sm2 = decision.Schedule;

            // 6. Update state fields.
            SrsSchedulingPolicy.Apply(state, decision, now);

            if (isNew)
                await _repository.AddAsync(state, cancellationToken);
            else if (decision.Applied)
                await _repository.UpdateAsync(state, cancellationToken);

            // 7. Write LearningEvent. SessionId (required FK) is satisfied by a
            //    short-lived StudySession created in the same transaction.
            var isCorrect = quality >= 3;
            var session = new StudySession
            {
                ClientKey = Guid.NewGuid(),
                UserId = userId,
                Mode = "REVIEW",
                QuizSetId = null,
                CategoryId = question.CategoryId,
                StartedAt = now,
                FinishedAt = now,
                DurationSeconds = 0,
                TotalQuestions = 1,
                CorrectCount = 0, // A subjective self-rating is not objective accuracy.
            };
            await _repository.AddStudySessionAsync(session, cancellationToken);

            var learningEvent = new LearningEvent
            {
                UserId = userId,
                QuestionId = request.QuestionId,
                Mode = "REVIEW",
                AttemptNo = await _repository.GetNextReviewAttemptAsync(userId, request.QuestionId, cancellationToken),
                Outcome = isCorrect ? LearningOutcomes.SelfMastered : LearningOutcomes.SelfNotMastered,
                IsCorrect = null,
                TimeSpentSeconds = null,
                AnsweredAt = now,
                DifficultySnapshot = question.Difficulty,
                CategoryIdSnapshot = question.CategoryId,
                QuizSetId = null,
                Session = session,
                SessionSequence = 1,
                QualityScore = quality,
                ReviewMethod = "SM2",
                ReviewRating = ratingNormalized,
                CreatedAt = now,
                SrsProcessedAt = now,
                SrsResult = decision.Outcome,
            };
            await _repository.AddLearningEventAsync(learningEvent, cancellationToken);

            // Stage derived mastery with the review. Persistence errors must propagate
            // or retry the complete unit, never leave partially staged changes hidden.
            await _mastery.StageRebuildAsync(userId, cancellationToken);

            // 9. Build response data + durable idempotency record (added to tracker
            //    before the atomic save so everything commits in one transaction).
            var data = BuildResponseData(state, sm2, quality, ratingNormalized);
            data.SchedulingApplied = decision.Applied;
            data.SchedulingOutcome = decision.Outcome;
            var response = new SubmitSrsReviewResponse
            {
                Success = true,
                Message = "Review processed successfully.",
                Data = data,
            };

            if (!string.IsNullOrWhiteSpace(idempotencyKey))
            {
                var idempotencyRecord = new SrsIdempotencyRecord
                {
                    UserId = userId,
                    Endpoint = endpoint,
                    Key = idempotencyKey,
                    PayloadHash = payloadHash!,
                    HashVersion = 1,
                    ResponseJson = JsonSerializer.Serialize(response),
                    CreatedAt = now,
                };
                await _repository.AddIdempotencyRecordAsync(idempotencyRecord, cancellationToken);
            }

            // 10. Save atomically: state + LearningEvent + session + idempotency
            //     record in one transaction (no nested transactions).
            // Existing SRS outcomes are inferred from SM2 ratings, not graded answers.
            if (_diagnosisService != null)
                await _diagnosisService.StageAsync(learningEvent, cancellationToken);
            await _repository.SaveChangesAsync(cancellationToken);

            return response;
        }

        // --- Read-side business logic ---

        /// <summary>
        /// Gets paged due reviews for a user (questions whose NextReviewAt is now or earlier).
        /// </summary>
        public async Task<(List<DTOs.SrsDueReviewDto> Items, int TotalCount)> GetDueReviewsAsync(
            int userId, int page, int pageSize, CancellationToken cancellationToken = default)
        {
            var offset = SrsInput.Offset(page, pageSize);
            return await _repository.GetDuePageAsync(userId, DateTime.UtcNow, offset, pageSize, cancellationToken);
        }

        /// <summary>
        /// Gets the approved content of one question in the caller's review queue
        /// (used by GET /api/srs/due/{questionId}/question). Read-only: the repository
        /// query is no-tracking and this method never saves changes.
        /// </summary>
        public async Task<DTOs.QuestionDto?> GetDueQuestionContentAsync(int userId, int questionId, CancellationToken cancellationToken = default)
        {
            if (questionId <= 0) throw new ValidException("questionId must be positive.");

            var question = await _repository.GetReviewQuestionContentAsync(userId, questionId, cancellationToken);
            if (question == null) return null;

            // Projected explicitly: the review reveal needs exact option identity and
            // correct-answer flags, and must never expose fields the model lacks.
            return new DTOs.QuestionDto
            {
                Id = question.Id,
                UserId = question.CreatorId,
                QuizSetId = question.QuizSetId,
                CategoryId = question.CategoryId,
                QuestionText = question.QuestionText,
                ImageUrl = question.ImageUrl,
                ExplanationText = question.ExplanationText,
                QuestionType = question.QuestionType,
                Difficulty = question.Difficulty,
                IsApproved = question.IsApproved,
                Options = question.Options
                    .OrderBy(o => o.DisplayOrder)
                    .Select(o => new DTOs.QuestionOptionDto
                    {
                        Id = o.Id,
                        QuestionId = o.QuestionId,
                        Key = o.Key,
                        Text = o.Text,
                        ImageUrl = o.ImageUrl,
                        IsCorrect = o.IsCorrect,
                        DisplayOrder = o.DisplayOrder,
                    })
                    .ToList(),
            };
        }

        /// <summary>
        /// Gets the review state for one question (used by GET /api/srs/state/{questionId}).
        /// </summary>
        public async Task<DTOs.GetReviewStateResponse?> GetReviewStateAsync(int userId, int questionId, CancellationToken cancellationToken = default)
        {
            if (questionId <= 0) throw new ValidException("questionId must be positive.");
            var state = await _repository.GetByUserAndQuestionAsync(userId, questionId, cancellationToken);

            if (state == null)
                return null;

            var now = DateTime.UtcNow;

            var dto = _mapper.Map<DTOs.GetReviewStateResponse>(state);
            dto.IsDue = state.NextReviewAt <= now;
            dto.SecondsUntilDue = dto.IsDue ? null : (long)(state.NextReviewAt - now).TotalSeconds;
            return dto;
        }

        /// <summary>
        /// Gets paged review history from the LearningEvent stream (GET /api/srs/history).
        /// </summary>
        public async Task<(List<DTOs.SrsReviewHistoryDto> Items, int TotalCount)> GetReviewHistoryAsync(
            int userId, int? questionId, DateTime? fromDate, DateTime? toDate,
            string? rating, int page, int pageSize, CancellationToken cancellationToken = default)
        {
            SrsInput.Offset(page, pageSize);
            fromDate = SrsInput.Utc(fromDate); toDate = SrsInput.Utc(toDate);
            if (fromDate > toDate) throw new ValidException("fromDate must not exceed toDate.");
            if (questionId <= 0) throw new ValidException("questionId must be positive.");
            if (rating != null)
            {
                rating = rating.Trim().ToUpperInvariant();
                try { SM2Scheduler.RatingToQuality(rating); }
                catch (KeyNotFoundException) { throw new ValidException("Invalid rating filter."); }
            }
            var (items, totalCount) = await _repository.GetReviewHistoryAsync(
                userId, questionId, fromDate, toDate, rating, page, pageSize, cancellationToken);

            var dtos = _mapper.Map<List<DTOs.SrsReviewHistoryDto>>(items);

            return (dtos, totalCount);
        }

        /// <summary>
        /// Gets SRS statistics for a user (GET /api/srs/statistics).
        /// </summary>
        public async Task<DTOs.GetReviewStatisticsResponse> GetStatisticsAsync(int userId, CancellationToken cancellationToken = default)
        {
            var aggregate = await _repository.GetStatisticsAsync(userId, cancellationToken);

            return new DTOs.GetReviewStatisticsResponse
            {
                TotalReviewed = aggregate.TotalReviewed,
                TotalDue = aggregate.TotalDue,
                TotalOverdue = aggregate.TotalOverdue,
                TotalMastered = null,
                TotalReviewsToday = aggregate.TotalReviewsToday,
                ReviewsByRating = aggregate.ReviewsByRating,
                SuccessRate = aggregate.SuccessRate,
                ObjectiveReviewCount = aggregate.ObjectiveReviewCount,
                ObjectiveAccuracy = aggregate.ObjectiveAccuracy,
                HasObjectiveAccuracy = aggregate.ObjectiveReviewCount > 0,
                TotalTrackedQuestions = aggregate.TotalTrackedQuestions,
            };
        }

        // --- Helpers ---

        private static string ComputePayloadHash(SubmitSrsReviewRequest request)
        {
            var json = JsonSerializer.Serialize(request);
            var bytes = Encoding.UTF8.GetBytes(json);
            using var sha = SHA256.Create();
            var hash = sha.ComputeHash(bytes);
            return Convert.ToHexString(hash);
        }

        private static DTOs.SrsReviewData BuildResponseData(
            UserReviewState state, SM2Scheduler.Sm2Result sm2, int quality, string rating)
        {
            return new DTOs.SrsReviewData
            {
                QuestionId = state.QuestionId,
                Rating = rating,
                Quality = sm2.Quality,
                RepetitionCount = sm2.RepetitionCount,
                EaseFactor = sm2.EaseFactor,
                Interval = sm2.IntervalDays,
                LastReviewedAt = sm2.LastReviewedAt,
                NextReviewAt = sm2.NextReviewAt,
                LapseCount = sm2.LapseCount,
            };
        }
    }
}
