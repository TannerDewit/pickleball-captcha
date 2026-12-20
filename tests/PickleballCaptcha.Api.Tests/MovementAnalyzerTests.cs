using PickleballCaptcha.Api.Dtos;
using PickleballCaptcha.Api.Services;

namespace PickleballCaptcha.Api.Tests;

public class MovementAnalyzerTests
{
    private const double Dt = 1000.0 / 60; // 60 Hz samples, in ms
    private readonly MovementAnalyzer _analyzer = new();

    [Fact]
    public void HumanLikeMovement_LooksHuman()
    {
        var result = _analyzer.Analyze(HumanLike(seed: 1));

        Assert.True(result.LooksHuman, Describe(result));
        Assert.Equal(1.0, result.HumanScore);
    }

    [Fact]
    public void ConstantSpeedStraightLines_LookAutomated()
    {
        var result = _analyzer.Analyze(LinearBot());

        Assert.False(result.LooksHuman, Describe(result));
        Assert.False(Check(result, "Speed varies naturally").Passed);
        Assert.False(Check(result, "Curved, imperfect paths").Passed);
        Assert.False(Check(result, "No constant-velocity gliding").Passed);
    }

    [Fact]
    public void Teleporting_LooksAutomated()
    {
        var result = _analyzer.Analyze(Teleporter());

        Assert.False(result.LooksHuman);
        Assert.False(Check(result, "No teleporting").Passed);
    }

    [Fact]
    public void TooLittleData_FailsEvenIfHumanLike()
    {
        var result = _analyzer.Analyze(HumanLike(seed: 2).Take(60).ToList());

        Assert.False(result.LooksHuman);
        Assert.False(Check(result, "Enough movement").Passed);
    }

    [Fact]
    public void ReportsPeakAcceleration()
    {
        var result = _analyzer.Analyze(HumanLike(seed: 3));

        Assert.True(result.PeakAcceleration > MovementAnalyzer.MinPeakAccel);
    }

    // ---- Synthetic movement ----

    /// <summary>
    /// Pauses, then smooth "minimum-jerk" reaches (the bell-shaped speed profile real arm
    /// movements have) along slightly curved paths, with a little hand tremor.
    /// </summary>
    private static List<TelemetrySample> HumanLike(int seed)
    {
        var rng = new Random(seed);
        var samples = new List<TelemetrySample>();
        double t = 0, x = 220, y = 600;
        double Noise() => (rng.NextDouble() - 0.5) * 0.8;

        while (t < 10_000)
        {
            for (int i = rng.Next(3, 15); i > 0; i--, t += Dt)
                samples.Add(new(t, x + Noise(), y + Noise()));

            double tx = 100 + rng.NextDouble() * 240, ty = 420 + rng.NextDouble() * 300;
            double dx = tx - x, dy = ty - y;
            double bend = (rng.NextDouble() - 0.5) * 0.3;
            int steps = (int)((250 + rng.NextDouble() * 400) / Dt);

            for (int i = 1; i <= steps; i++, t += Dt)
            {
                double tau = (double)i / steps;
                double s = 10 * Math.Pow(tau, 3) - 15 * Math.Pow(tau, 4) + 6 * Math.Pow(tau, 5);
                double side = bend * Math.Sin(Math.PI * tau);
                samples.Add(new(t, x + dx * s - dy * side + Noise(), y + dy * s + dx * side + Noise()));
            }
            x = tx;
            y = ty;
        }
        return samples;
    }

    /// <summary>A simple script: straight lines between points at one constant speed.</summary>
    private static List<TelemetrySample> LinearBot()
    {
        var rng = new Random(7);
        var samples = new List<TelemetrySample>();
        double t = 0, x = 220, y = 600;
        const double speed = 600; // px/s

        while (t < 10_000)
        {
            double tx = 100 + rng.NextDouble() * 240, ty = 420 + rng.NextDouble() * 300;
            double dist = Math.Sqrt((tx - x) * (tx - x) + (ty - y) * (ty - y));
            int steps = Math.Max(1, (int)(dist / (speed * Dt / 1000)));
            for (int i = 1; i <= steps; i++, t += Dt)
                samples.Add(new(t, x + (tx - x) * i / steps, y + (ty - y) * i / steps));
            x = tx;
            y = ty;
        }
        return samples;
    }

    /// <summary>Jumps straight to new positions and holds there.</summary>
    private static List<TelemetrySample> Teleporter()
    {
        var samples = new List<TelemetrySample>();
        double t = 0;
        for (int jump = 0; jump < 20; jump++)
        {
            double x = jump % 2 == 0 ? 100 : 400;
            for (int i = 0; i < 30; i++, t += Dt) samples.Add(new(t, x, 600));
        }
        return samples;
    }

    private static MovementCheck Check(MovementAnalysis result, string name) =>
        result.Checks.Single(c => c.Name == name);

    private static string Describe(MovementAnalysis result) =>
        string.Join("; ", result.Checks.Select(c => $"{c.Name}: {(c.Passed ? "pass" : "FAIL")} ({c.Detail})"));
}
