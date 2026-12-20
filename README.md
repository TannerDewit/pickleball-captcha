# Pickleball CAPTCHA

A CAPTCHA you pass by **beating a bot in a best-of-3 pickleball match**. While you play, the
game records your cursor movement, and the server checks that it moves like a human hand
rather than a script before issuing a verification token.

**Stack:** ASP.NET Core Web API (C#, .NET 11) · Angular 22 (TypeScript, HTML5 Canvas) ·
SQL Server with Entity Framework Core · xUnit and Vitest

## How it works

1. **Pick a difficulty.** Bot profiles (reaction delay, top speed, aim error, miss chance)
   are stored in SQL and served by the API, so difficulty is data, not code.
2. **Play.** The paddle follows your mouse. Swing speed *and* acceleration toward the net set
   the shot's power; power sets depth, and the angle can send it wide. Real rules apply:
   out-balls, the kitchen (non-volley zone), and the two-bounce limit.
3. **Server-side verdict.** The API analyzes the cursor telemetry (speed variation, path
   curvature, constant-velocity gliding, teleporting, real swings). You pass if you won the
   match *and* moved like a human.
4. **Token.** A passed session gets a signed, time-limited (5 min), single-use token that a
   website's backend can check with `POST /api/captcha/verify`.

## Engineering highlights

- **Fixed-timestep game loop** (120 Hz physics, rendering interpolated at the display rate),
  so the game plays the same on any monitor.
- **Smoothed cursor kinematics:** velocity and acceleration use exponential moving averages,
  so uneven mouse event timing doesn't cause jitter.
- **Swept collision detection** between ball and paddle, so fast swings can't pass through the ball.
- **The game engine is plain TypeScript** with no dependency on Angular, so it's unit-tested headlessly.
- **The bot AI is ordinary deterministic code** (trajectory prediction plus tunable human-like
  error), not a model running in the loop.
- **Attempt metrics are logged to SQL:** result, score, longest rally, peak cursor
  acceleration, human score and completion time.

## Project layout

```
src/PickleballCaptcha.Api/       ASP.NET Core Web API
  Controllers/                   /api/botprofiles, /api/captcha/...
  Services/                      MovementAnalyzer, CaptchaTokenService
  Data/                          EF Core DbContext + migrations
  Models/, Dtos/                 database entities, API contracts
src/pickleball-captcha-web/      Angular app
  src/app/game/                  engine, physics, rules, bot, renderer, telemetry
  src/app/captcha/               difficulty → match → result flow
  src/app/core/                  API client and models
tests/PickleballCaptcha.Api.Tests/  xUnit tests for the movement analyzer
```

## Running locally

Prerequisites: .NET 11 SDK, Node.js 22+, SQL Server Express (or edit the connection string
in `appsettings.json`), and the EF Core CLI (`dotnet tool install --global dotnet-ef`).

```bash
# Database (creates it and seeds the bot profiles)
cd src/PickleballCaptcha.Api
dotnet ef database update

# API on http://localhost:5218
dotnet run --launch-profile http

# Frontend on http://localhost:4200 (proxies /api to the API)
cd ../pickleball-captcha-web
npm install
npx ng serve
```

Tests: `dotnet test` from the repository root, and `npx ng test` in `src/pickleball-captcha-web`.

## Limitations

- **The match score is reported by the client.** The server checks that the score and the
  telemetry are plausible, but it doesn't replay the match itself.
- **Movement analysis is heuristic.** It stops simple scripts, not a determined attacker.
