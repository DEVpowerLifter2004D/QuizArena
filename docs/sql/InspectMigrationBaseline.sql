/* Read-only inspection. Execute in the explicitly selected development database.
   No CREATE/ALTER/DROP, migration application, history insertion or data repair.
   A result of B is a preflight result, not a guarantee that every historical object matches. */
SET NOCOUNT ON;
DECLARE @Applied TABLE (MigrationId nvarchar(150) PRIMARY KEY);
DECLARE @Expected TABLE (Ordinal int PRIMARY KEY, MigrationId nvarchar(150));
DECLARE @Issues TABLE (Code nvarchar(80), Detail nvarchar(400));
INSERT @Expected VALUES
 (1,N'20260501025417_AddEmailVerificationTable'),
 (2,N'20260902165031_AddQuickMatchUserStats'),
 (3,N'20260903161100_AddQuickMatchTables'),
 (4,N'20260918180830_AddStudySessionAndAiBattleTables'),
 (5,N'20260927190437_AddLearningEventAndAnswerOutcome'),
 (6,N'20260928180406_AddLearningEventAttemptNoUniqueIndex'),
 (7,N'20260929182109_AddKnowledgeStructureAndMastery'),
 (8,N'20261005161435_AddRecommendationImpression'),
 (9,N'20261102152638_AddRoomGameMvp'),
 (10,N'20261102160437_AddRoomQuestionSnapshots'),
 (11,N'20261211163014_AddSrsReviewFoundation'),
 (12,N'20261212000000_AddSrsIdempotencyTable'),
 (13,N'20261212174340_AddMisconceptionDiagnosis'),
 (14,N'20261212225140_HardenMisconceptionPhaseOne'),
 (15,N'20261212231434_AddMisconceptionCycleEvidenceBoundary'),
 (16,N'20261213002842_HardenSrsLearningFlow'),
 (17,N'20261213120000_FinalizeLearningConsistency');

IF OBJECT_ID(N'dbo.__EFMigrationsHistory', N'U') IS NOT NULL
    INSERT @Applied EXEC sys.sp_executesql N'SELECT MigrationId FROM dbo.__EFMigrationsHistory';
IF EXISTS(SELECT 1 FROM @Applied a WHERE NOT EXISTS(SELECT 1 FROM @Expected e WHERE e.MigrationId=a.MigrationId))
    INSERT @Issues VALUES(N'UNKNOWN_HISTORY',N'History contains migrations outside the inspected chain.');
IF EXISTS(SELECT 1 FROM @Expected e WHERE e.Ordinal <
    (SELECT MAX(x.Ordinal) FROM @Expected x JOIN @Applied a ON a.MigrationId=x.MigrationId)
    AND NOT EXISTS(SELECT 1 FROM @Applied a WHERE a.MigrationId=e.MigrationId))
    INSERT @Issues VALUES(N'HISTORY_GAP',N'Migration history is not a contiguous prefix of the expected chain.');

DECLARE @SrsHistory bit=IIF(EXISTS(SELECT 1 FROM @Applied WHERE MigrationId=N'20261212000000_AddSrsIdempotencyTable'),1,0);
IF EXISTS(SELECT 1 FROM @Applied WHERE MigrationId=N'20261213120000_FinalizeLearningConsistency')
BEGIN
    IF COL_LENGTH(N'dbo.Questions',N'CalibrationVersion') IS NULL OR
       COL_LENGTH(N'dbo.LearningEvents',N'SessionSequence') IS NULL OR COL_LENGTH(N'dbo.LearningEvents',N'SrsResult') IS NULL OR
       COL_LENGTH(N'dbo.StudyAnswers',N'ChosenOptionKeysJson') IS NULL OR COL_LENGTH(N'dbo.StudyAnswers',N'SessionSequence') IS NULL OR
       COL_LENGTH(N'dbo.StudySessions',N'PayloadHash') IS NULL OR COL_LENGTH(N'dbo.StudySessions',N'PayloadHashVersion') IS NULL
        INSERT @Issues VALUES(N'LEARNING_METADATA_MISMATCH',N'Final learning migration history exists but required metadata is absent.');
    IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.LearningEvents') AND name=N'IX_LearningEvents_SessionId_SessionSequence' AND is_unique=1 AND is_disabled=0)
        INSERT @Issues VALUES(N'EVENT_SEQUENCE_INDEX_MISMATCH',N'Unique nullable event sequence index is absent or disabled.');
END;
DECLARE @FoundationHistory bit=IIF(EXISTS(SELECT 1 FROM @Applied WHERE MigrationId=N'20261211163014_AddSrsReviewFoundation'),1,0);
IF @SrsHistory=1 AND OBJECT_ID(N'dbo.SrsIdempotencyRecords',N'U') IS NULL
    INSERT @Issues VALUES(N'MISSING_SRS_TABLE',N'History records idempotency migration but its table is absent.');
IF @FoundationHistory=1 AND OBJECT_ID(N'dbo.UserReviewStates',N'U') IS NULL
    INSERT @Issues VALUES(N'MISSING_REVIEW_TABLE',N'History records SRS foundation but review states are absent.');
IF @FoundationHistory=0 AND OBJECT_ID(N'dbo.UserReviewStates',N'U') IS NOT NULL
    INSERT @Issues VALUES(N'UNTRACKED_SRS_FOUNDATION',N'SRS review states exist without the foundation migration history ID.');
IF @SrsHistory=0 AND OBJECT_ID(N'dbo.SrsIdempotencyRecords',N'U') IS NOT NULL
    INSERT @Issues VALUES(N'UNTRACKED_SRS_IDEMPOTENCY',N'SRS idempotency records exist without the corresponding migration history ID.');

IF OBJECT_ID(N'dbo.UserReviewStates',N'U') IS NOT NULL
BEGIN
    IF NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.UserReviewStates') AND name=N'RowVersion' AND system_type_id=189 AND is_nullable=0)
        INSERT @Issues VALUES(N'ROWVERSION_MISMATCH',N'SRS RowVersion is absent or does not use SQL Server rowversion.');
    IF COL_LENGTH(N'dbo.UserReviewStates',N'EaseFactor') IS NULL OR
       COL_LENGTH(N'dbo.UserReviewStates',N'QuestionId') IS NULL OR COL_LENGTH(N'dbo.UserReviewStates',N'UserId') IS NULL
        INSERT @Issues VALUES(N'REVIEW_SCHEMA_MISMATCH',N'Required SRS state columns are absent.');
END;
-- Accumulate orphan findings separately so classification is machine-readable.
DECLARE @Counts TABLE (Value bigint);
IF OBJECT_ID(N'dbo.UserReviewStates',N'U') IS NOT NULL AND OBJECT_ID(N'dbo.Users',N'U') IS NOT NULL AND OBJECT_ID(N'dbo.Questions',N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.UserReviewStates',N'QuestionId') IS NOT NULL AND COL_LENGTH(N'dbo.UserReviewStates',N'UserId') IS NOT NULL
BEGIN
    INSERT @Counts EXEC sys.sp_executesql N'SELECT COUNT_BIG(*) FROM dbo.UserReviewStates s LEFT JOIN dbo.Users u ON u.Id=s.UserId LEFT JOIN dbo.Questions q ON q.Id=s.QuestionId WHERE u.Id IS NULL OR q.Id IS NULL';
    IF EXISTS(SELECT 1 FROM @Counts WHERE Value>0) INSERT @Issues VALUES(N'REVIEW_ORPHANS',N'SRS state references a missing user or question.');
END;
DELETE FROM @Counts;
IF OBJECT_ID(N'dbo.SrsIdempotencyRecords',N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'dbo.SrsIdempotencyRecords',N'Key')<>400 OR COL_LENGTH(N'dbo.SrsIdempotencyRecords',N'PayloadHash')<>128
       OR COL_LENGTH(N'dbo.SrsIdempotencyRecords',N'Key') IS NULL OR COL_LENGTH(N'dbo.SrsIdempotencyRecords',N'PayloadHash') IS NULL
        INSERT @Issues VALUES(N'IDEMPOTENCY_SCHEMA_MISMATCH',N'Key/PayloadHash columns do not match the migration.');
    IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.SrsIdempotencyRecords') AND name=N'IX_SrsIdempotencyRecords_UserId_Endpoint_Key' AND is_unique=1 AND is_disabled=0)
        INSERT @Issues VALUES(N'IDEMPOTENCY_INDEX_MISMATCH',N'Expected unique idempotency index is absent or disabled.');
    IF OBJECT_ID(N'dbo.Users',N'U') IS NOT NULL AND COL_LENGTH(N'dbo.SrsIdempotencyRecords',N'UserId') IS NOT NULL
    BEGIN
        INSERT @Counts EXEC sys.sp_executesql N'SELECT COUNT_BIG(*) FROM dbo.SrsIdempotencyRecords s LEFT JOIN dbo.Users u ON u.Id=s.UserId WHERE u.Id IS NULL';
        IF EXISTS(SELECT 1 FROM @Counts WHERE Value>0) INSERT @Issues VALUES(N'IDEMPOTENCY_ORPHANS',N'Idempotency record references a missing user.');
    END;
END;
IF OBJECT_ID(N'dbo.LearningEvents',N'U') IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.LearningEvents') AND name=N'IX_LearningEvents_UserId_QuestionId_Mode_AttemptNo' AND is_unique=1 AND is_disabled=0)
    INSERT @Issues VALUES(N'EVENT_INDEX_MISMATCH',N'Expected event-stream unique index is absent or disabled.');
IF OBJECT_ID(N'dbo.UserReviewStates',N'U') IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.UserReviewStates') AND name=N'IX_UserReviewStates_UserId_QuestionId' AND is_unique=1 AND is_disabled=0)
    INSERT @Issues VALUES(N'REVIEW_INDEX_MISMATCH',N'Expected unique user/question review index is absent or disabled.');
IF OBJECT_ID(N'dbo.MisconceptionCycles',N'U') IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.MisconceptionCycles') AND name=N'IX_MisconceptionCycles_UserMisconceptionId'
    AND is_unique=1 AND is_disabled=0 AND has_filter=1
    AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(filter_definition,' ',''),'(',''),')',''),'[',''),']','')=N'EndedAtISNULL')
    INSERT @Issues VALUES(N'OPEN_CYCLE_INDEX_MISMATCH',N'The one-open-cycle filtered unique index is absent, disabled or has a different predicate.');
IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE parent_object_id IN
    (OBJECT_ID(N'dbo.UserReviewStates'),OBJECT_ID(N'dbo.SrsIdempotencyRecords'),OBJECT_ID(N'dbo.MisconceptionEvidence'),OBJECT_ID(N'dbo.MisconceptionStateTransitions'))
    AND (is_disabled=1 OR is_not_trusted=1))
    INSERT @Issues VALUES(N'UNTRUSTED_FOREIGN_KEY',N'A relevant foreign key is disabled or untrusted.');
DELETE FROM @Counts;
IF OBJECT_ID(N'dbo.MisconceptionEvidence',N'U') IS NOT NULL AND OBJECT_ID(N'dbo.UserMisconceptions',N'U') IS NOT NULL AND OBJECT_ID(N'dbo.LearningEvents',N'U') IS NOT NULL
BEGIN
    INSERT @Counts EXEC sys.sp_executesql N'SELECT COUNT_BIG(*) FROM dbo.MisconceptionEvidence e LEFT JOIN dbo.UserMisconceptions m ON m.Id=e.UserMisconceptionId LEFT JOIN dbo.LearningEvents l ON l.Id=e.LearningEventId WHERE m.Id IS NULL OR l.Id IS NULL OR m.UserId<>l.UserId OR e.QuestionId<>l.QuestionId';
    IF EXISTS(SELECT 1 FROM @Counts WHERE Value>0) INSERT @Issues VALUES(N'DIAGNOSIS_IDENTITY_MISMATCH',N'Historical evidence source user/question does not match its aggregate.');
END;

DECLARE @Baseline nchar(1)=CASE
 WHEN NOT EXISTS(SELECT 1 FROM sys.tables WHERE is_ms_shipped=0 AND name<>N'__EFMigrationsHistory') THEN N'A'
 WHEN NOT EXISTS(SELECT 1 FROM @Applied) THEN N'D'
 WHEN (OBJECT_ID(N'dbo.SrsIdempotencyRecords',N'U') IS NOT NULL AND @SrsHistory=0)
   OR (OBJECT_ID(N'dbo.UserReviewStates',N'U') IS NOT NULL AND @FoundationHistory=0) THEN N'C'
 WHEN EXISTS(SELECT 1 FROM @Issues) THEN N'E'
 ELSE N'B' END;
SELECT @Baseline AS BaselineCode, DB_NAME() AS DatabaseName,
    CASE @Baseline WHEN N'A' THEN N'Empty database; verify full EF Migrate in an isolated environment.'
    WHEN N'B' THEN N'Tracked prefix; review metadata below and test upgrade on a copy before applying.'
    WHEN N'C' THEN N'SRS table without its history ID. STOP: do not create it again or insert history blindly.'
    WHEN N'D' THEN N'Untracked schema: EnsureCreated or manual provisioning is possible; provenance cannot be inferred from schema alone.'
    ELSE N'Incompatible data/history/schema. STOP and reconcile under a reviewed plan.' END AS Recommendation;
SELECT Code,Detail FROM @Issues ORDER BY Code;
SELECT e.Ordinal,e.MigrationId,IIF(a.MigrationId IS NULL,0,1) AS Applied FROM @Expected e LEFT JOIN @Applied a ON a.MigrationId=e.MigrationId ORDER BY e.Ordinal;
SELECT OBJECT_NAME(i.object_id) AS TableName,i.name,i.is_unique,i.filter_definition,i.is_disabled
FROM sys.indexes i WHERE i.object_id IN (OBJECT_ID(N'dbo.UserReviewStates'),OBJECT_ID(N'dbo.SrsIdempotencyRecords'),OBJECT_ID(N'dbo.LearningEvents'),OBJECT_ID(N'dbo.MisconceptionCycles')) AND i.name IS NOT NULL;
SELECT OBJECT_NAME(parent_object_id) AS TableName,name,is_disabled,is_not_trusted FROM sys.foreign_keys
WHERE parent_object_id IN (OBJECT_ID(N'dbo.UserReviewStates'),OBJECT_ID(N'dbo.SrsIdempotencyRecords'),OBJECT_ID(N'dbo.MisconceptionEvidence'),OBJECT_ID(N'dbo.MisconceptionStateTransitions'));
SELECT OBJECT_NAME(object_id) AS TableName, name AS ColumnName, TYPE_NAME(system_type_id) AS DataType, is_nullable
FROM sys.columns WHERE
 (object_id=OBJECT_ID(N'dbo.Questions') AND name=N'CalibrationVersion') OR
 (object_id=OBJECT_ID(N'dbo.LearningEvents') AND name IN (N'SessionSequence',N'SrsResult',N'SrsProcessedAt')) OR
 (object_id=OBJECT_ID(N'dbo.StudyAnswers') AND name IN (N'SessionSequence',N'ChosenOptionKeysJson')) OR
 (object_id=OBJECT_ID(N'dbo.StudySessions') AND name IN (N'PayloadHash',N'PayloadHashVersion'));
