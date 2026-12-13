using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using QuizArena.Data;

namespace QuizArena.Tests;

[CollectionDefinition("Hardening SQL", DisableParallelization = true)]
public class HardeningSqlCollection { }

public sealed class HardeningSqlFactAttribute : FactAttribute
{
    public HardeningSqlFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("QUIZARENA_HARDENING_SQLSERVER")))
            Skip = "Set QUIZARENA_HARDENING_SQLSERVER to the dedicated QuizArenaHardeningTests LocalDB instance.";
    }
}

public sealed class HardeningSqlTheoryAttribute : TheoryAttribute
{
    public HardeningSqlTheoryAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("QUIZARENA_HARDENING_SQLSERVER")))
            Skip = "Requires dedicated QuizArenaHardeningTests LocalDB disposable databases.";
    }
}

/// <summary>Destructive fixtures are restricted to a dedicated LocalDB instance and generated databases.</summary>
public abstract class HardeningSqlDatabase : IAsyncLifetime
{
    protected string ConnectionString { get; private set; } = null!;
    protected AppDbContext Context { get; private set; } = null!;
    protected virtual bool CreateSchema => true;

    public async Task InitializeAsync()
    {
        var configured = Environment.GetEnvironmentVariable("QUIZARENA_HARDENING_SQLSERVER");
        if (string.IsNullOrWhiteSpace(configured)) return;
        var builder = new SqlConnectionStringBuilder(configured);
        if (!builder.DataSource.Equals(@"(localdb)\QuizArenaHardeningTests", StringComparison.OrdinalIgnoreCase) || !builder.IntegratedSecurity)
            throw new InvalidOperationException("SQL hardening tests require the dedicated QuizArenaHardeningTests LocalDB instance and integrated security.");
        builder.InitialCatalog = "QuizArena_HardeningTests_" + Guid.NewGuid().ToString("N");
        ConnectionString = builder.ConnectionString;
        // Verify the instance without inspecting or opening any application database.
        var master = new SqlConnectionStringBuilder(ConnectionString) { InitialCatalog = "master" };
        await using (var connection = new SqlConnection(master.ConnectionString))
        {
            await connection.OpenAsync();
            await using var command = connection.CreateCommand();
            command.CommandText = "SELECT CAST(SERVERPROPERTY('IsLocalDB') AS int)";
            if (!Equals(await command.ExecuteScalarAsync(), 1)) throw new InvalidOperationException("Expected LocalDB.");
        }
        Context = NewContext();
        if (CreateSchema)
        {
            await Context.Database.EnsureCreatedAsync();
            await MisconceptionTests.SeedAsync(Context);
        }
    }

    protected AppDbContext NewContext(params IInterceptor[] interceptors) => new(
        new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(ConnectionString).AddInterceptors(interceptors).Options);

    public async Task DisposeAsync()
    {
        if (ConnectionString == null) return;
        if (Context != null) await Context.DisposeAsync();
        var builder = new SqlConnectionStringBuilder(ConnectionString);
        if (!builder.DataSource.Equals(@"(localdb)\QuizArenaHardeningTests", StringComparison.OrdinalIgnoreCase) ||
            !builder.InitialCatalog.StartsWith("QuizArena_HardeningTests_", StringComparison.Ordinal))
            throw new InvalidOperationException("Refusing to delete a non-test database.");
        await using var cleanup = NewContext();
        await cleanup.Database.EnsureDeletedAsync();
    }
}
