using System.Net;
using Gateway.Data;
using Gateway.Extensions;
using Gateway.Options;
using Gateway.Routing;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Xunit;

namespace Gateway.Tests;

/// <summary>The real routes and rate limit policies on a loopback port; nothing is forwarded.</summary>
public class RateLimitTests
{
    private sealed class LimitedGateway(WebApplication app, HttpClient client) : IAsyncDisposable
    {
        public static async Task<LimitedGateway> StartAsync(Dictionary<string, string?> settings)
        {
            var builder = WebApplication.CreateBuilder();
            builder.Logging.ClearProviders();
            builder.WebHost.UseUrls("http://127.0.0.1:0");
            settings["Cors:AllowedOrigins:0"] = "http://localhost";
            builder.Configuration.AddInMemoryCollection(settings);

            var configs = new[]
            {
                Project("identity", backend: "http://identity-api:8080/api", frontend: null),
                Project("alpha", backend: null, frontend: "http://alpha-web:8080/"),
                Project("beta", backend: null, frontend: "http://beta-web:8080/")
            };

            builder.Services.AddOptions<RateLimitOptions>().BindConfiguration(RateLimitOptions.SectionName);
            builder.Services.AddGatewayRateLimiting();
            builder.Services.AddGatewayCors();
            builder.Services.AddAuthentication();
            builder.Services.AddAuthorization();
            builder.Services.AddReverseProxy().LoadFromMemory(
                configs.SelectMany(c => c.Routes).ToList(), configs.SelectMany(c => c.Clusters).ToList());

            var app = builder.Build();
            app.UseCors();
            app.UseRateLimiter();
            app.UseAuthorization();
            app.MapReverseProxy(proxy => proxy.Use((HttpContext context, RequestDelegate _) =>
            {
                context.Response.StatusCode = StatusCodes.Status204NoContent;
                return Task.CompletedTask;
            }));
            await app.StartAsync();

            var address = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.First();
            return new LimitedGateway(app, new HttpClient { BaseAddress = new Uri(address) });
        }

        private static ProjectConfig Project(string slug, string? backend, string? frontend)
        {
            var row = new ProjectRow
            {
                Id = Guid.NewGuid(),
                Slug = slug,
                BackendUrl = backend,
                FrontendUrl = frontend,
                TokenMode = ProxyConfigBuilder.PassThrough,
                IsActive = true
            };
            Assert.True(ProxyConfigBuilder.TryBuild(row, out var config, out var problem), problem);
            return config!;
        }

        /// <summary>How many of <paramref name="count"/> calls to the path got through.</summary>
        public async Task<int> AllowedAsync(string path, int count)
        {
            var allowed = 0;
            for (var i = 0; i < count; i++)
            {
                using var response = await client.PostAsync(path, null);
                if (response.StatusCode == HttpStatusCode.NoContent)
                {
                    allowed++;
                }
                else
                {
                    Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
                }
            }

            return allowed;
        }

        public async ValueTask DisposeAsync()
        {
            client.Dispose();
            await app.DisposeAsync();
        }
    }

    private sealed class ProductionEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Production";
        public string ApplicationName { get; set; } = "tests";
        public string ContentRootPath { get; set; } = string.Empty;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private static Dictionary<string, string?> Limits() => new()
    {
        ["RateLimiting:AuthPerMinute"] = "2",
        ["RateLimiting:SessionPerMinute"] = "4",
        ["RateLimiting:FrontendPerMinute"] = "3"
    };

    [Theory]
    [InlineData("/api/identity/auth/refresh")]
    [InlineData("/api/identity/auth/logout")]
    [InlineData("/api/identity/AUTH/Refresh/")]
    public async Task Session_calls_have_their_own_limit(string path)
    {
        await using var gateway = await LimitedGateway.StartAsync(Limits());

        Assert.Equal(2, await gateway.AllowedAsync("/api/identity/auth/login", 5));
        Assert.Equal(4, await gateway.AllowedAsync(path, 6));
    }

    [Fact]
    public async Task Credential_calls_share_one_limit()
    {
        await using var gateway = await LimitedGateway.StartAsync(Limits());

        Assert.Equal(2, await gateway.AllowedAsync("/api/identity/auth/login", 2));
        Assert.Equal(0, await gateway.AllowedAsync("/api/identity/auth/register", 1));
        Assert.Equal(0, await gateway.AllowedAsync("/api/identity/auth/refresh-me", 1));
    }

    [Fact]
    public async Task Each_app_frontend_is_counted_on_its_own()
    {
        await using var gateway = await LimitedGateway.StartAsync(Limits());

        Assert.Equal(3, await gateway.AllowedAsync("/apps/alpha/index.html", 5));
        Assert.Equal(3, await gateway.AllowedAsync("/apps/beta/index.html", 5));
    }

    [Fact]
    public async Task An_override_applies_to_its_app_only()
    {
        var settings = Limits();
        settings["RateLimiting:Projects:Alpha:FrontendPerMinute"] = "5";
        await using var gateway = await LimitedGateway.StartAsync(settings);

        Assert.Equal(5, await gateway.AllowedAsync("/apps/alpha/index.html", 7));
        Assert.Equal(3, await gateway.AllowedAsync("/apps/beta/index.html", 5));
    }

    [Theory]
    [InlineData("RateLimiting:SessionPerMinute", "0")]
    [InlineData("RateLimiting:FrontendPerMinute", "0")]
    [InlineData("RateLimiting:Projects:alpha:FrontendPerMinute", "0")]
    [InlineData("RateLimiting:Projects:alpha:FrontendPerMinute", "-5")]
    public void A_limit_below_one_is_refused(string key, string value)
    {
        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(
            new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { [key] = value }).Build());
        services.AddGatewayOptions(new ProductionEnvironment());
        using var provider = services.BuildServiceProvider();

        Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IOptions<RateLimitOptions>>().Value);
    }
}
