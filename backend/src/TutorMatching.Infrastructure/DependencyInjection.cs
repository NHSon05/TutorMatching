using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using StackExchange.Redis;
using TutorMatching.Application.Abstractions;
using TutorMatching.Infrastructure.Auditing;
using TutorMatching.Infrastructure.Authentication;
using TutorMatching.Infrastructure.Email;
using TutorMatching.Infrastructure.Extraction;
using TutorMatching.Infrastructure.Persistence;
using TutorMatching.Infrastructure.Storage;
using TutorMatching.Infrastructure.Time;

namespace TutorMatching.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "ConnectionStrings:DefaultConnection is required.");
        }

        services.AddOptions<SmtpOptions>()
            .Bind(configuration.GetSection("Smtp"))
            .Validate(options => !string.IsNullOrWhiteSpace(options.Host), "Smtp: Host is required")
            .Validate(options => options.Port is > 0 and <= 65535, "Smtp: Port is invalid")
            .Validate(options => options.TimeoutSeconds is >= 1 and <= 120, "Smtp: TimeoutSeconds must be between 1 and 120")
            .Validate(options => System.Net.Mail.MailAddress.TryCreate(options.FromAddress, out _), "Smtp: FromAddress is invalid")
            .ValidateOnStart();

        services.AddTransient<IEmailSender, SmtpEmailSender>();

        services.AddDbContext<ApplicationDbContext>(options =>
            options.UseTutorMatchingDatabase(connectionString));

        var redisConnectionString = configuration.GetConnectionString("Redis")
            ?? configuration["REDIS_CONNECTION_STRING"]
            ?? "localhost:6379";

        services.TryAddSingleton<IConnectionMultiplexer>(_ =>
        {
            var redisOptions = ConfigurationOptions.Parse(redisConnectionString);
            redisOptions.AbortOnConnectFail = false;
            redisOptions.ConnectTimeout = 2000;
            return ConnectionMultiplexer.Connect(redisOptions);
        });

        services.AddHealthChecks()
            .AddCheck<RedisHealthCheck>("redis");

        services.AddDataProtection();

        services.AddIdentityCore<ApplicationUser>(options =>
            {
                options.User.RequireUniqueEmail = true;
                options.Password.RequiredLength = 8;
                options.Password.RequireDigit = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;
                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddUserStore<ApplicationUserStore>()
            .AddSignInManager()
            .AddDefaultTokenProviders();

        services.AddScoped<DevelopmentDataSeeder>();
        services.TryAddSingleton<TimeProvider>(TimeProvider.System);
        services.TryAddSingleton<IClock, SystemClock>();
        services.AddScoped<IAuditWriter, AuditWriter>();
        services.AddScoped<IAccountService, IdentityAccountService>();
        services.AddScoped<ITokenSessionService, TokenSessionService>();
        services.AddOptions<GoogleOptions>().Bind(configuration.GetSection(GoogleOptions.SectionName));
        services.TryAddSingleton<IGoogleIdTokenVerifier, GoogleIdTokenVerifier>();
        services.AddSingleton<IPendingGoogleRegistrationProtector, DataProtectionPendingGoogleRegistrationProtector>();
        services.AddScoped<IExternalAccountService, IdentityExternalAccountService>();
        services.AddScoped<IFileStorageService, Storage.LocalFileStorageService>();
        services.AddScoped<Application.Tutors.ITutorOnboardingService, Tutors.TutorOnboardingService>();
        services.AddSingleton<Application.Tutors.ICvFileInspector, Tutors.CvFileInspector>();
        services.AddOptions<Tutors.GeminiOptions>().Configure(options =>
        {
            options.ApiKey = configuration["GEMINI_API_KEY"] ?? string.Empty;
            if (configuration["GEMINI_MODEL"] is { Length: > 0 } model) options.Model = model;
        });
        services.AddHttpClient<Application.Tutors.ICvExtractor, Tutors.GeminiCvExtractor>(client =>
        {
            client.BaseAddress = Tutors.GeminiCvExtractor.BaseAddress;
            client.Timeout = Tutors.GeminiCvExtractor.Timeout;
        }).RedactLoggedHeaders([Tutors.GeminiCvExtractor.ApiKeyHeader]);
        services.AddScoped<Application.Tutors.ExtractTutorCvHandler>();
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();
        services.AddScoped<Application.Tutors.IPublicTutorService, Tutors.PublicTutorService>();
        services.AddScoped<Application.Tutors.ITutorReviewService, Tutors.TutorReviewService>();
        services.AddScoped<Application.Tutors.ITutorOfferService, Tutors.TutorOfferService>();
        services.AddScoped<Application.Tutors.ITutorWorkspaceService, Tutors.TutorWorkspaceService>();
        services.AddScoped<Application.Tutors.IDemandApplicationService, Tutors.DemandApplicationService>();
        services.AddScoped<Application.Catalog.ICatalogService, Catalog.CatalogService>();
        services.AddScoped<Application.Hiring.IHireRequestStore, Hiring.HireRequestStore>();
        services.AddScoped<Application.Hiring.IHireRequestQueries, Hiring.HireRequestQueries>();
        services.AddScoped<Application.Administration.IAdminService, Administration.AdminService>();
        services.AddScoped<Application.Tutors.ISavedTutorService, Tutors.SavedTutorService>();
        services.AddScoped<Application.Administration.Users.IAdminUserStore, Administration.AdminUserStore>();
        services.AddScoped<Application.Administration.Users.AdminUsersService>();
        services.AddScoped<Application.Administration.Dashboard.IAdminDashboardQuery, Administration.AdminDashboardQuery>();
        services.AddScoped<Application.Messaging.IMessagingService, Messaging.MessagingService>();
        services.AddScoped<Application.Notifications.INotificationService, Notifications.NotificationService>();
        services.AddSingleton<IRedisDeduplicationService, RedisDeduplicationService>();
        services.AddScoped<IPublicDemandIngestionService, PublicDemandIngestionService>();
        services.AddSingleton<RegexEntityExtractor>();
        services.AddSingleton<AddressResolutionService>();
        services.TryAddSingleton<ILlmEntityExtractor, NoOpLlmEntityExtractor>();
        services.AddScoped<IExtractionService, HybridExtractionService>();
        services.AddSingleton<ITextEmbeddingService, DeterministicTextEmbeddingService>();
        services.AddSingleton<IMatchingEngine, Application.Tutors.MatchingEngine>();
        services.AddSingleton<ISseNotificationPublisher, RedisSseNotificationPublisher>();
        services.AddScoped<IDemandMatchingStore, Tutors.EfDemandMatchingStore>();
        services.AddScoped<Application.Tutors.SubmitPublicTutorDemandHandler>();

        return services;
    }

    public static async Task SeedDevelopmentDataAsync(
        this IServiceProvider services,
        bool isDevelopment)
    {
        if (!isDevelopment)
        {
            return;
        }

        await using var scope = services.CreateAsyncScope();
        await scope.ServiceProvider
            .GetRequiredService<DevelopmentDataSeeder>()
            .SeedAsync();
    }
}
