using System.Threading.RateLimiting;
using Gateway.Access;
using Gateway.Data;
using Gateway.Options;
using Gateway.Routing;
using Gateway.Tokens;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Yarp.ReverseProxy.Configuration;
using Yarp.ReverseProxy.Model;
using Yarp.ReverseProxy.Transforms;

namespace Gateway.Extensions;

public static class GatewayServiceExtensions
{
    public static IServiceCollection AddGatewayOptions(this IServiceCollection services, IHostEnvironment environment)
    {
        services.AddOptions<IdentityOptions>()
            .BindConfiguration(IdentityOptions.SectionName)
            .ValidateDataAnnotations()
            .Validate(
                o => environment.IsDevelopment() || !o.InternalKey.StartsWith(IdentityOptions.PlaceholderKeyPrefix, StringComparison.Ordinal),
                "Identity:InternalKey is still the placeholder. Set the key identity expects from the gateway outside Development (for example with the Identity__InternalKey environment variable).")
            .ValidateOnStart();

        services.AddOptions<RoutingOptions>().BindConfiguration(RoutingOptions.SectionName).ValidateDataAnnotations().ValidateOnStart();
        services.AddOptions<RateLimitOptions>()
            .BindConfiguration(RateLimitOptions.SectionName)
            .ValidateDataAnnotations()
            // Data annotations do not look inside the dictionary.
            .Validate(
                o => o.Projects.Values.All(p => p.FrontendPerMinute is null or (>= 1 and <= RateLimitOptions.MaxPerMinute)),
                "RateLimiting:Projects:<slug>:FrontendPerMinute must be between 1 and 1000000.")
            .ValidateOnStart();
        services.AddOptions<FrontendCorsOptions>().BindConfiguration(FrontendCorsOptions.SectionName).ValidateDataAnnotations().ValidateOnStart();

        return services;
    }

    /// <summary>
    /// Takes the client address from <c>X-Forwarded-For</c>, but only when the request comes from a trusted proxy (the reverse proxy
    /// in front of the gateway). Everyone else's forwarding headers are ignored. <c>Proxy:TrustedNetworks</c> lists CIDR ranges;
    /// the default is the private range Docker uses for its networks, where only the reverse proxy can reach the gateway.
    /// </summary>
    public static IServiceCollection AddGatewayForwardedHeaders(this IServiceCollection services, IConfiguration configuration)
    {
        var trusted = configuration.GetSection("Proxy:TrustedNetworks").Get<string[]>() ?? ["172.16.0.0/12"];

        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.ForwardLimit = 1;
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
            foreach (var network in trusted)
            {
                options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse(network));
            }
        });

        return services;
    }

    /// <summary>Read-only access to the tables the gateway needs: <c>core.Projects</c>, <c>core.ProjectMembers</c>, <c>identity.Users</c>.</summary>
    public static IServiceCollection AddGatewayData(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("PostgresConnection")
            ?? throw new InvalidOperationException("ConnectionStrings:PostgresConnection is not configured.");

        services.AddDbContextFactory<GatewayDbContext>(options => options
            .UseNpgsql(connectionString)
            .UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking));

        return services;
    }

    /// <summary>YARP with routes from the database, plus the access check and token exchange that run before forwarding.</summary>
    public static IServiceCollection AddGatewayProxy(this IServiceCollection services)
    {
        services.AddSingleton<DbProxyConfigProvider>();
        services.AddSingleton<IProxyConfigProvider>(sp => sp.GetRequiredService<DbProxyConfigProvider>());
        services.AddHostedService<ProjectConfigPoller>();

        services.AddReverseProxy().AddTransforms(context =>
        {
            // The gateway is the first hop: ignore any forwarding headers the client sent and set our own.
            context.AddXForwarded(ForwardedTransformActions.Set);
            context.AddRequestHeaderRemove("Forwarded");
        });

        services.TryAddSingleton(TimeProvider.System);
        services.AddMemoryCache();
        services.AddSingleton<TtlCache>();
        services.AddSingleton<IProjectAccessService, ProjectAccessService>();

        services.AddHttpClient<IdentityTokenClient>((sp, client) => IdentityTokenClient.Configure(client, sp.GetRequiredService<IOptions<IdentityOptions>>().Value));
        services.AddScoped<IProjectTokenProvider, ProjectTokenProvider>();

        return services;
    }

    /// <summary>
    /// Per user (per IP when anonymous) for the APIs, per IP and app for the frontends, and per IP for identity's auth
    /// endpoints, with the session calls counted apart from the ones that take a password or send an email.
    /// </summary>
    public static IServiceCollection AddGatewayRateLimiting(this IServiceCollection services)
    {
        services.AddRateLimiter(_ => { });
        services.AddOptions<RateLimiterOptions>().Configure<IOptions<RateLimitOptions>>((limiter, limits) =>
        {
            limiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            limiter.AddPolicy(ProxyConfigBuilder.DefaultRateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                context.User.FindFirst("sub")?.Value is { } sub ? "user:" + sub : "ip:" + ClientKey(context),
                _ => PerMinute(limits.Value.DefaultPerMinute)));

            limiter.AddPolicy(ProxyConfigBuilder.AuthRateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                "ip:" + ClientKey(context),
                _ => PerMinute(limits.Value.AuthPerMinute)));

            limiter.AddPolicy(ProxyConfigBuilder.SessionRateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                "ip:" + ClientKey(context),
                _ => PerMinute(limits.Value.SessionPerMinute)));

            limiter.AddPolicy(ProxyConfigBuilder.FrontendRateLimitPolicy, context =>
            {
                // From the matched route, not the path the client wrote.
                var slug = RouteSlug(context);
                return RateLimitPartition.GetFixedWindowLimiter(
                    "app:" + slug + "|ip:" + ClientKey(context),
                    _ => PerMinute(limits.Value.FrontendPerMinuteFor(slug)));
            });
        });

        return services;
    }

    /// <summary>Lets the single-page apps listed in <c>Cors:AllowedOrigins</c> call the gateway with cookies.</summary>
    public static IServiceCollection AddGatewayCors(this IServiceCollection services)
    {
        services.AddCors();
        services.AddOptions<CorsOptions>().Configure<IOptions<FrontendCorsOptions>>((cors, frontend) =>
            cors.AddPolicy(ProxyConfigBuilder.CorsPolicy, policy => policy
                .WithOrigins(frontend.Value.AllowedOrigins)
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials()
                .WithExposedHeaders("X-Correlation-Id")));

        return services;
    }

    private static string ClientKey(HttpContext context) => context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

    private static string RouteSlug(HttpContext context) =>
        context.GetEndpoint()?.Metadata.GetMetadata<RouteModel>()?.Config.Metadata?.GetValueOrDefault(ProxyConfigBuilder.SlugKey)
        ?? string.Empty;

    private static FixedWindowRateLimiterOptions PerMinute(int permits) => new()
    {
        PermitLimit = permits,
        Window = TimeSpan.FromMinutes(1),
        QueueLimit = 0
    };
}
