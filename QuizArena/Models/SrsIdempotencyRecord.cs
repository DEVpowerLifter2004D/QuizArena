using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace QuizArena.Models
{
    /// <summary>
    /// Durable idempotency record for SRS write endpoints.
    ///
    /// Guarantees that a client retry with the same Idempotency-Key (scoped by
    /// UserId + Endpoint + Key) does not cause duplicate processing, even after
    /// an application restart. The response payload is stored so an idempotent
    /// replay can return the exact same result without re-running business logic.
    ///
    /// Unique constraint: (UserId, Endpoint, Key).
    /// </summary>
    public class SrsIdempotencyRecord
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int UserId { get; set; }
        [JsonIgnore]
        public User User { get; set; } = null!;

        /// <summary>Endpoint path, e.g. "POST /api/srs/review".</summary>
        [Required]
        [MaxLength(100)]
        public string Endpoint { get; set; } = string.Empty;

        /// <summary>Idempotency-Key header value.</summary>
        [Required]
        [MaxLength(200)]
        public string Key { get; set; } = string.Empty;

        /// <summary>SHA-256 hex of the request payload, used to detect key/payload mismatch.</summary>
        [Required]
        [MaxLength(64)]
        public string PayloadHash { get; set; } = string.Empty;
        /// <summary>0 = legacy raw DTO hash; 1 = normalized request hash.</summary>
        public int HashVersion { get; set; }

        /// <summary>JSON-serialized response that was returned for this key.</summary>
        [Required]
        public string ResponseJson { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
