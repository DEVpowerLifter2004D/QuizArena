using QuizArena.Exceptions;

namespace QuizArena.Services;

public static class SrsInput
{
    public static int Offset(int page, int pageSize)
    {
        if (page < 1 || pageSize is < 1 or > 100 || ((long)page - 1) * pageSize > int.MaxValue)
            throw new ValidException("Page must be positive, pageSize must be 1..100, and the offset must fit Int32.");
        return (page - 1) * pageSize;
    }
    public static void Key(string? key)
    {
        if (key != null && (key.Length is < 1 or > 200 || key.Any(c => c < 33 || c > 126)))
            throw new ValidException("Idempotency-Key must contain 1..200 printable ASCII characters without spaces.");
    }
    public static DateTime? Utc(DateTime? time)
    {
        if (!time.HasValue) return null;
        if (time.Value.Kind != DateTimeKind.Utc) throw new ValidException("Date filters must specify UTC using the Z suffix.");
        return time;
    }
}
