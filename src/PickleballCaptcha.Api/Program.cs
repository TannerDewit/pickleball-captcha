using Microsoft.EntityFrameworkCore;
using PickleballCaptcha.Api.Data;
using PickleballCaptcha.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Dependency injection: register services the app can ask for
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddDbContext<CaptchaDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("CaptchaDb")));
builder.Services.AddDataProtection();                 // encrypts and signs verification tokens
builder.Services.AddSingleton<MovementAnalyzer>();    // stateless, so one shared instance is fine
builder.Services.AddSingleton<CaptchaTokenService>();

var app = builder.Build();

// Middleware pipeline: what each request passes through
if (app.Environment.IsDevelopment())
    app.MapOpenApi();   // API description at /openapi/v1.json

app.MapControllers();
app.Run();
