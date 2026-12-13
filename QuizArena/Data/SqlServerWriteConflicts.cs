using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace QuizArena.Data;

/// <summary>Recognizes only the SQL Server uniqueness races owned by a caller's unit of work.</summary>
public static class SqlServerWriteConflicts
{
    public const int MaxCommitAttempts = 3;

    public static bool IsUniqueViolation(DbUpdateException exception, params string[] indexes) =>
        exception.InnerException is SqlException sql && sql.Errors.Cast<SqlError>().Any(error =>
            error.Number is 2601 or 2627 && indexes.Any(index =>
                error.Message.Contains("'" + index + "'", StringComparison.OrdinalIgnoreCase)));

    // FK/CHECK (547), deadlock (1205), connection failures and unknown duplicate keys
    // intentionally propagate. They are not an idempotency replay or a proven retryable race.
}
