using AutoMapper;
using FluentValidation;
using Microsoft.Extensions.Logging;
using QuizArena.DTOs;
using QuizArena.Exceptions;
using QuizArena.Interfaces;
using QuizArena.Models;

namespace QuizArena.Services
{
    public class QuestionService : IQuestionService
    {
        private readonly IQuestionRepository _questionRepository;
        private readonly IMapper _mapper;
        private readonly IValidator<QuestionDto> _validator;
        private readonly ILogger<QuestionService> _logger;
        private readonly IMediaStorageService? _mediaStorage;

        public QuestionService(
            IQuestionRepository questionRepository,
            IMapper mapper,
            IValidator<QuestionDto> validator,
            ILogger<QuestionService>? logger = null,
            IMediaStorageService? mediaStorage = null)
        {
            _questionRepository = questionRepository;
            _mapper = mapper;
            _validator = validator;
            _logger = logger ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<QuestionService>.Instance;
            _mediaStorage = mediaStorage;
        }

        public async Task<QuestionDto> CreateQuestionAsync(QuestionDto questionDto)
        {
            NormalizeOptions(questionDto);

            var validation = await _validator.ValidateAsync(questionDto);
            if (!validation.IsValid)
                throw new ValidException(validation.Errors.First().ErrorMessage);

            // CategoryId la nullable trong model moi - chi check neu co gia tri
            if (questionDto.CategoryId.HasValue && !await _questionRepository.CategoryExistsAsync(questionDto.CategoryId.Value))
                throw new NotFoundException(questionDto.CategoryId.ToString(), "Category");

            await ThrowIfDuplicateInQuizSetAsync(questionDto.QuizSetId, questionDto.QuestionText, excludeQuestionId: null);

            var question = _mapper.Map<Question>(questionDto);
            question.Options = questionDto.Options.Select(o => new QuestionOption
            { Key = o.Key, Text = o.Text, ImageUrl = o.ImageUrl, IsCorrect = o.IsCorrect, DisplayOrder = o.DisplayOrder }).ToList();
            question.CreatorId = questionDto.UserId;
            // Phase 1 governance: approval state is server-controlled.
            // Client-supplied IsApproved is ignored (see UserProfile mapping) and
            // every new question starts as DRAFT, regardless of who creates it.
            question.IsApproved = false;
            var created = await _questionRepository.CreateQuestionAsync(question);
            _logger.LogInformation(
                "Question {QuestionId} created as draft by user {UserId}.",
                created.Id, question.CreatorId);
            return _mapper.Map<QuestionDto>(created);
        }

        public async Task<PagedResult<QuestionDto>> GetQuestionsAsync(QuestionQuery query)
        {
            query.Page = Math.Max(1, query.Page);
            query.PageSize = Math.Clamp(query.PageSize, 1, 100);

            var result = await _questionRepository.GetQuestionsAsync(query);
            return new PagedResult<QuestionDto>
            {
                Items = _mapper.Map<List<QuestionDto>>(result.Items),
                Page = result.Page,
                PageSize = result.PageSize,
                TotalCount = result.TotalCount,
            };
        }

        public async Task<List<QuestionDto>> GetQuestionsByCategoryAsync(int categoryId)
        {
            if (!await _questionRepository.CategoryExistsAsync(categoryId))
                throw new NotFoundException(categoryId.ToString(), "Category");

            var questions = await _questionRepository.GetQuestionsByCategoryAsync(categoryId);
            return _mapper.Map<List<QuestionDto>>(questions);
        }

        public async Task<CursorResult<QuestionDto>> GetQuestionsByQuizSetCursorAsync(int quizSetId, int? cursor, int limit, bool approvedOnly)
        {
            var result = await _questionRepository.GetQuestionsByQuizSetCursorAsync(quizSetId, cursor, limit, approvedOnly);
            return new CursorResult<QuestionDto>
            {
                Items = _mapper.Map<List<QuestionDto>>(result.Items),
                NextCursor = result.NextCursor,
                HasMore = result.HasMore,
            };
        }

        public async Task<QuestionDto> UpdateQuestionAsync(int questionId, QuestionDto questionDto, int userId)
        {
            NormalizeOptions(questionDto);

            var validation = await _validator.ValidateAsync(questionDto);
            if (!validation.IsValid)
                throw new ValidException(validation.Errors.First().ErrorMessage);

            if (questionDto.CategoryId.HasValue && !await _questionRepository.CategoryExistsAsync(questionDto.CategoryId.Value))
                throw new NotFoundException(questionDto.CategoryId.ToString(), "Category");

            var question = await _questionRepository.GetQuestionByIdAsync(questionId);

            // Model moi: CreatorId thay vi UserId
            if (question.CreatorId != userId)
                throw new UnauthorizedException("Ban khong co quyen sua cau hoi nay.");

            var wasApproved = question.IsApproved;
            var originalQuizSetId = question.QuizSetId;
            // Media lifecycle: remember what the committed row referenced before the edit.
            var previousImageUrls = new List<string?>(question.Options.Count + 1) { question.ImageUrl };
            previousImageUrls.AddRange(question.Options.Select(option => option.ImageUrl));

            _mapper.Map(questionDto, question);
            question.CreatorId = userId;
            // Phase 1 governance: route identity wins — the DTO must not move the
            // question to another key/quiz-set (prevents key tampering and hopping
            // a question into someone else's set via a crafted payload, which would
            // bypass that set's ownership check in AddQuestionToQuizSet).
            // QuizSetId is therefore immutable via update; adding to a set goes
            // through POST /api/quizsets/{id}/questions (owner-checked) only.
            question.Id = questionId;
            question.QuizSetId = originalQuizSetId;
            // Phase 1 governance: client cannot control approval via update
            // (IsApproved is ignored by the mapper). Editing an approved question
            // sends it back to DRAFT so the change gets re-reviewed instead of
            // silently modifying approved content consumed by learners.
            if (wasApproved)
            {
                question.IsApproved = false;
                _logger.LogInformation(
                    "Question {QuestionId} edited by owner {UserId}; reset to draft for re-review.",
                    questionId, userId);
            }
            // Reuse tracked options by normalized key; client option identities cannot attach a foreign graph.
            var previousOptions = question.Options.ToDictionary(o => o.Key, StringComparer.OrdinalIgnoreCase);
            question.Options = questionDto.Options.Select(o =>
            {
                var option = previousOptions.GetValueOrDefault(o.Key) ?? new QuestionOption();
                option.Key = o.Key; option.Text = o.Text; option.ImageUrl = o.ImageUrl;
                option.IsCorrect = o.IsCorrect; option.DisplayOrder = o.DisplayOrder;
                return option;
            }).ToList();
            await ThrowIfDuplicateInQuizSetAsync(question.QuizSetId, question.QuestionText, excludeQuestionId: questionId);
            await _questionRepository.UpdateQuestionAsync(question);

            // Only after the new references are committed: drop application-owned assets
            // that the edit removed and that nothing else still references.
            var retained = new HashSet<string>(StringComparer.Ordinal);
            if (!string.IsNullOrWhiteSpace(question.ImageUrl)) retained.Add(question.ImageUrl!);
            foreach (var option in question.Options)
            {
                if (!string.IsNullOrWhiteSpace(option.ImageUrl)) retained.Add(option.ImageUrl!);
            }
            await CleanupUnreferencedImagesAsync(
                previousImageUrls.Where(url => !string.IsNullOrWhiteSpace(url) && !retained.Contains(url!)));

            return _mapper.Map<QuestionDto>(question);
        }

        public async Task DeleteQuestionAsync(int questionId, int userId)
        {
            var question = await _questionRepository.GetQuestionByIdAsync(questionId);

            // Model moi: CreatorId thay vi UserId
            if (question.CreatorId != userId)
                throw new UnauthorizedException("Ban khong co quyen xoa cau hoi nay.");

            // Media lifecycle: capture references before the row (and its options) disappears.
            var imageUrls = new List<string?>(question.Options.Count + 1) { question.ImageUrl };
            imageUrls.AddRange(question.Options.Select(option => option.ImageUrl));

            await _questionRepository.DeleteQuestionAsync(questionId);
            await CleanupUnreferencedImagesAsync(imageUrls);
        }

        public async Task<List<QuestionDto>> GetRandomQuestionsAsync(int? categoryId, int? difficulty, int count)
        {
            if (count <= 0)
                throw new ValidException("Count phai lon hon 0.");

            if (categoryId.HasValue && !await _questionRepository.CategoryExistsAsync(categoryId.Value))
                throw new NotFoundException(categoryId.Value.ToString(), "Category");

            var questions = await _questionRepository.GetRandomQuestionsAsync(categoryId, difficulty, count);
            return _mapper.Map<List<QuestionDto>>(questions);
        }

        // GetRandomQuestionsByUserAsync: doi UserId → CreatorId trong repository
        public async Task<List<QuestionDto>> GetRandomQuestionsByCreatorAsync(int creatorId, int? categoryId, int count)
        {
            if (count <= 0)
                throw new ValidException("Count phai lon hon 0.");

            var questions = await _questionRepository.GetRandomQuestionsByCreatorAsync(creatorId, categoryId, count);
            return _mapper.Map<List<QuestionDto>>(questions);
        }

        /// <summary>
        /// Phase 1 governance: admin-only approval. The question must satisfy all
        /// approval preconditions (see <see cref="QuestionGovernance.GetApprovalIssues"/>);
        /// otherwise a <see cref="ValidException"/> (HTTP 400) lists every reason.
        /// Normal users are rejected here as a backstop — the controller additionally
        /// enforces <c>[Authorize(Roles = "Admin")]</c> (HTTP 401 anonymous / 403 user).
        /// </summary>
        public async Task<QuestionDto> ApproveQuestionAsync(int questionId, int adminUserId, bool isAdmin)
        {
            if (!isAdmin)
                throw new UnauthorizedException("Chi Admin moi co quyen duyet cau hoi.");

            var question = await _questionRepository.GetQuestionByIdAsync(questionId);

            var categoryExists = !question.CategoryId.HasValue
                || await _questionRepository.CategoryExistsAsync(question.CategoryId.Value);
            var issues = QuestionGovernance.GetApprovalIssues(question, categoryExists);
            if (issues.Count > 0)
                throw new ValidException("Question is not eligible for approval: " + string.Join(" ", issues));

            await ThrowIfDuplicateInQuizSetAsync(question.QuizSetId, question.QuestionText, excludeQuestionId: questionId);

            question.IsApproved = true;
            await _questionRepository.UpdateQuestionAsync(question);
            _logger.LogInformation(
                "Question {QuestionId} approved by admin {AdminUserId}.",
                questionId, adminUserId);
            return _mapper.Map<QuestionDto>(question);
        }

        /// <summary>
        /// Phase 1 governance: admin-only reject/unapprove. Never deletes the question.
        /// </summary>
        public async Task<QuestionDto> RejectQuestionAsync(int questionId, int adminUserId, bool isAdmin)
        {
            if (!isAdmin)
                throw new UnauthorizedException("Chi Admin moi co quyen tu choi duyet cau hoi.");

            var question = await _questionRepository.GetQuestionByIdAsync(questionId);
            question.IsApproved = false;
            await _questionRepository.UpdateQuestionAsync(question);
            _logger.LogInformation(
                "Question {QuestionId} rejected (unapproved) by admin {AdminUserId}.",
                questionId, adminUserId);
            return _mapper.Map<QuestionDto>(question);
        }

        /// <summary>
        /// Phase 1 duplicate detection (application-level, scoped to the same QuizSet).
        /// Normalization: trim + lowercase + collapse whitespace.
        /// Throws <see cref="ConflictException"/> (HTTP 409) on duplicates.
        /// A DB unique index is intentionally NOT added in Phase 1 (see Phase 2 notes).
        /// </summary>
        private async Task ThrowIfDuplicateInQuizSetAsync(int? quizSetId, string? questionText, int? excludeQuestionId)
        {
            var normalized = QuestionGovernance.NormalizeQuestionText(questionText);
            if (string.IsNullOrEmpty(normalized)) return;
            if (await _questionRepository.ExistsNormalizedDuplicateAsync(quizSetId, normalized, excludeQuestionId))
                throw new ConflictException("A question with the same text already exists in this quiz set.");
        }

        /// <summary>
        /// Best-effort Cloudinary cleanup for question/option images that are no longer
        /// referenced. An asset is deleted only when (a) the media service can prove the
        /// URL is application-owned and (b) no question or option still stores it.
        /// Cleanup failures never fail the caller: the database edit already committed.
        /// </summary>
        private async Task CleanupUnreferencedImagesAsync(IEnumerable<string?> candidates)
        {
            if (_mediaStorage is null) return;

            foreach (var url in candidates
                .Where(url => !string.IsNullOrWhiteSpace(url))
                .Select(url => url!.Trim())
                .Distinct(StringComparer.Ordinal))
            {
                try
                {
                    if (await _questionRepository.IsImageUrlReferencedAsync(url)) continue;
                    await _mediaStorage.DeleteIfApplicationOwnedAsync(url);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(
                        "Media cleanup was skipped for one question image ({ErrorType}).", ex.GetType().Name);
                }
            }
        }

        private static void NormalizeOptions(QuestionDto questionDto)
        {
            if (questionDto.Options.Count == 0)
            {
                var legacyOptions = new[]
                {
                    questionDto.OptionA,
                    questionDto.OptionB,
                    questionDto.OptionC,
                    questionDto.OptionD
                };

                questionDto.Options = legacyOptions
                    .Select((text, index) => new { Text = text?.Trim(), Index = index })
                    .Where(option => !string.IsNullOrWhiteSpace(option.Text))
                    .Select(option => new QuestionOptionDto
                    {
                        Key = ((char)('A' + option.Index)).ToString(),
                        Text = option.Text!,
                        IsCorrect = string.Equals(option.Text, questionDto.CorrectAnswer?.Trim(), StringComparison.OrdinalIgnoreCase)
                            || string.Equals(((char)('A' + option.Index)).ToString(), questionDto.CorrectAnswer?.Trim(), StringComparison.OrdinalIgnoreCase),
                        DisplayOrder = option.Index + 1
                    })
                    .ToList();
            }

            questionDto.Options = questionDto.Options
                .Where(option => !string.IsNullOrWhiteSpace(option.Text))
                .OrderBy(option => option.DisplayOrder == 0 ? int.MaxValue : option.DisplayOrder)
                .Select((option, index) => new QuestionOptionDto
                {
                    Id = option.Id,
                    QuestionId = option.QuestionId,
                    Key = string.IsNullOrWhiteSpace(option.Key)
                        ? ((char)('A' + index)).ToString()
                        : option.Key.Trim(),
                    Text = option.Text.Trim(),
                    ImageUrl = string.IsNullOrWhiteSpace(option.ImageUrl) ? null : option.ImageUrl.Trim(),
                    IsCorrect = option.IsCorrect,
                    DisplayOrder = index + 1
                })
                .ToList();

            questionDto.OptionA = questionDto.Options.ElementAtOrDefault(0)?.Text;
            questionDto.OptionB = questionDto.Options.ElementAtOrDefault(1)?.Text;
            questionDto.OptionC = questionDto.Options.ElementAtOrDefault(2)?.Text;
            questionDto.OptionD = questionDto.Options.ElementAtOrDefault(3)?.Text;
            questionDto.CorrectAnswer = questionDto.Options.FirstOrDefault(option => option.IsCorrect)?.Text;
        }
    }
}
