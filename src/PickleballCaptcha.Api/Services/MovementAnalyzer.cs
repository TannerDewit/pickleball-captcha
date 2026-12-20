using PickleballCaptcha.Api.Dtos;

namespace PickleballCaptcha.Api.Services;

public record MovementCheck(string Name, bool Passed, double Value, string Detail);

public record MovementAnalysis(
    bool LooksHuman, double HumanScore, double PeakAcceleration, IReadOnlyList<MovementCheck> Checks);

/// <summary>
/// Heuristics that tell human mouse movement apart from scripted movement.
/// People speed up and slow down smoothly, move in slight curves with a little tremor, and
/// never hold a perfectly constant velocity. Simple bots teleport, or glide in straight
/// lines at a constant speed.
/// </summary>
public class MovementAnalyzer
{
    public const int MinSamples = 120;             // ~2 s of data at 60 Hz
    public const double MinDurationSeconds = 3;
    public const int MinMovingSamples = 30;
    public const double MovingSpeed = 30;          // px/s; slower than this counts as holding still
    public const double TeleportSpeed = 15_000;    // px/s; faster than any real hand
    public const double MinSpeedVariation = 0.25;  // coefficient of variation of speed while moving
    public const double MinMedianTurn = 0.01;      // radians of direction change per sample
    public const double SteadyAccel = 150;         // px/s²; below this the cursor is "gliding"
    public const double MaxSteadyFraction = 0.5;
    public const double MinPeakAccel = 2_000;      // px/s²; at least one real swing
    public const double PassScore = 0.75;          // fraction of behaviour checks that must pass

    public MovementAnalysis Analyze(IReadOnlyList<TelemetrySample> samples)
    {
        var points = samples.OrderBy(s => s.T).ToList();
        var velocities = Derivative(points.Select(p => new Vec(p.T, p.X, p.Y)).ToList());
        var smoothed = MovingAverage(velocities, window: 3);
        var accelerations = Derivative(smoothed);

        double duration = points.Count > 1 ? (points[^1].T - points[0].T) / 1000 : 0;
        var movingSpeeds = velocities.Select(v => v.Length).Where(s => s > MovingSpeed).ToList();
        var checks = new List<MovementCheck>();

        // 1. Gate: enough data to judge at all.
        bool enoughData = points.Count >= MinSamples && duration >= MinDurationSeconds
                          && movingSpeeds.Count >= MinMovingSamples;
        checks.Add(new("Enough movement", enoughData, duration,
            $"{points.Count} samples over {duration:F1} s; moving in {movingSpeeds.Count}"));

        // 2. Gate: no position jumps faster than a hand can move.
        double topSpeed = velocities.Count > 0 ? velocities.Max(v => v.Length) : 0;
        bool noTeleport = topSpeed < TeleportSpeed;
        checks.Add(new("No teleporting", noTeleport, topSpeed,
            $"Top speed {topSpeed:F0} px/s (limit {TeleportSpeed:F0})"));

        // 3. Humans speed up and slow down; bots often move at one constant speed.
        double variation = CoefficientOfVariation(movingSpeeds);
        checks.Add(new("Speed varies naturally", variation >= MinSpeedVariation, variation,
            $"Speed variation {variation:F2} (needs ≥ {MinSpeedVariation})"));

        // 4. Human paths curve and wobble; scripted paths are perfectly straight.
        double medianTurn = Median(TurnAngles(velocities));
        checks.Add(new("Curved, imperfect paths", medianTurn >= MinMedianTurn, medianTurn,
            $"Median direction change {medianTurn:F3} rad per sample (needs ≥ {MinMedianTurn})"));

        // 5. Humans almost never glide at a perfectly constant velocity.
        var movingAccels = accelerations.Where((_, i) => smoothed[i + 1].Length > MovingSpeed).ToList();
        double steadyFraction = movingAccels.Count == 0
            ? 1
            : movingAccels.Count(a => a.Length < SteadyAccel) / (double)movingAccels.Count;
        checks.Add(new("No constant-velocity gliding", steadyFraction <= MaxSteadyFraction, steadyFraction,
            $"{steadyFraction:P0} of moving time at constant velocity (max {MaxSteadyFraction:P0})"));

        // 6. At least one real swing (also logged to the database).
        double peakAccel = accelerations.Count > 0 ? accelerations.Max(a => a.Length) : 0;
        checks.Add(new("Real swings", peakAccel >= MinPeakAccel, peakAccel,
            $"Peak acceleration {peakAccel:F0} px/s² (needs ≥ {MinPeakAccel:F0})"));

        var behaviour = checks.Skip(2).ToList();
        double humanScore = behaviour.Count(c => c.Passed) / (double)behaviour.Count;
        bool looksHuman = enoughData && noTeleport && humanScore >= PassScore;

        return new MovementAnalysis(looksHuman, humanScore, peakAccel, checks);
    }

    /// <summary>A 2D value at time T (ms): a position, velocity or acceleration.</summary>
    private readonly record struct Vec(double T, double X, double Y)
    {
        public double Length => Math.Sqrt(X * X + Y * Y);
    }

    /// <summary>Rate of change per second between consecutive values.</summary>
    private static List<Vec> Derivative(List<Vec> values)
    {
        var result = new List<Vec>();
        for (int i = 1; i < values.Count; i++)
        {
            double dt = (values[i].T - values[i - 1].T) / 1000;
            if (dt <= 0) continue;
            result.Add(new Vec(values[i].T, (values[i].X - values[i - 1].X) / dt, (values[i].Y - values[i - 1].Y) / dt));
        }
        return result;
    }

    /// <summary>Trailing average over the last <paramref name="window"/> values, to tame sensor noise.</summary>
    private static List<Vec> MovingAverage(List<Vec> values, int window)
    {
        var result = new List<Vec>(values.Count);
        for (int i = 0; i < values.Count; i++)
        {
            int from = Math.Max(0, i - window + 1);
            int n = i - from + 1;
            double x = 0, y = 0;
            for (int j = from; j <= i; j++) { x += values[j].X; y += values[j].Y; }
            result.Add(new Vec(values[i].T, x / n, y / n));
        }
        return result;
    }

    /// <summary>Absolute change in direction between consecutive moving velocity samples.</summary>
    private static List<double> TurnAngles(List<Vec> velocities)
    {
        var angles = new List<double>();
        for (int i = 1; i < velocities.Count; i++)
        {
            Vec a = velocities[i - 1], b = velocities[i];
            if (a.Length <= MovingSpeed || b.Length <= MovingSpeed) continue;
            double cross = a.X * b.Y - a.Y * b.X;
            double dot = a.X * b.X + a.Y * b.Y;
            angles.Add(Math.Abs(Math.Atan2(cross, dot)));
        }
        return angles;
    }

    private static double CoefficientOfVariation(List<double> values)
    {
        if (values.Count < 2) return 0;
        double mean = values.Average();
        if (mean == 0) return 0;
        double variance = values.Sum(v => (v - mean) * (v - mean)) / values.Count;
        return Math.Sqrt(variance) / mean;
    }

    private static double Median(List<double> values)
    {
        if (values.Count == 0) return 0;
        var sorted = values.Order().ToList();
        int mid = sorted.Count / 2;
        return sorted.Count % 2 == 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    }
}
