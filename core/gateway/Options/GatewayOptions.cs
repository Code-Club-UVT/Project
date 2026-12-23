using System.ComponentModel.DataAnnotations;

namespace Gateway.Options;

/// <summary>How the gateway reaches identity's internal endpoint (token exchange).</summary>
public sealed class IdentityOptions
{
    public const string SectionName = "Identity";
    public const string PlaceholderKeyPrefix = "CHANGE-ME";

    /// <summary>Root URL of identity, without <c>/api</c>, for example <c>http://identity-api:8080</c>.</summary>
    [Required, Url]
    public string InternalUrl { get; set; } = string.Empty;

    /// <summary>Sent as <c>X-Internal-Key</c>; must equal identity's <c>InternalAuth:Callers:gateway</c>.</summary>
    [Required, MinLength(32)]
    public string InternalKey { get; set; } = string.Empty;

    [Range(1, 60)]
    public int TimeoutSeconds { get; set; } = 5;
}

/// <summary>How fresh the data from the database has to be, and how long old data may be used if the database is down.</summary>
public sealed class RoutingOptions
{
    public const string SectionName = "Routing";

    /// <summary>How often the project list is read to update the routes.</summary>
    [Range(1, 600)]
    public int PollSeconds { get; set; } = 30;

    /// <summary>How long a user's access to a project is cached. A revoked grant or a disabled user can keep working this long.</summary>
    [Range(1, 600)]
    public int AccessCacheSeconds { get; set; } = 30;

    /// <summary>When the database cannot be read, an entry older than its cache time but younger than this is still used. After that: 503.</summary>
    [Range(1, 3600)]
    public int StaleGraceSeconds { get; set; } = 300;
}

public sealed class RateLimitOptions
{
    public const string SectionName = "RateLimiting";
    public const int MaxPerMinute = 1_000_000;

    /// <summary>Per client IP, for identity's credential and email endpoints (login, register, password reset, ...).</summary>
    [Range(1, 100000)]
    public int AuthPerMinute { get; set; } = 50;

    /// <summary>Per client IP, for identity's session endpoints (refresh, logout): they use the refresh cookie, not a password.</summary>
    [Range(1, 100000)]
    public int SessionPerMinute { get; set; } = 300;

    /// <summary>Per client IP and app, for the static files of a frontend, unless <see cref="Projects"/> says otherwise.</summary>
    [Range(1, MaxPerMinute)]
    public int FrontendPerMinute { get; set; } = 300;

    /// <summary>Per user (or per IP when anonymous), for everything else.</summary>
    [Range(1, MaxPerMinute)]
    public int DefaultPerMinute { get; set; } = 300;

    /// <summary>Limits of single projects, by slug.</summary>
    public Dictionary<string, ProjectRateLimitOptions> Projects { get; } = new(StringComparer.OrdinalIgnoreCase);

    public int FrontendPerMinuteFor(string slug) =>
        Projects.TryGetValue(slug, out var project) && project.FrontendPerMinute is { } limit ? limit : FrontendPerMinute;
}

public sealed class ProjectRateLimitOptions
{
    /// <summary>Replaces <see cref="RateLimitOptions.FrontendPerMinute"/> for this project; absent keeps the general limit.</summary>
    public int? FrontendPerMinute { get; set; }
}

public sealed class FrontendCorsOptions
{
    public const string SectionName = "Cors";

    /// <summary>Origins of the single-page apps that may call the gateway with credentials.</summary>
    [Required, MinLength(1)]
    public string[] AllowedOrigins { get; set; } = [];
}
