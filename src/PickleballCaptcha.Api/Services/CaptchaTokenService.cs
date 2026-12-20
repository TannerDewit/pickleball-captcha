using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;

namespace PickleballCaptcha.Api.Services;

/// <summary>
/// Issues and checks verification tokens. ASP.NET Core's Data Protection API encrypts and
/// signs the session ID, so the token can't be forged or edited, and it expires on its own.
/// </summary>
public class CaptchaTokenService(IDataProtectionProvider provider)
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);

    private readonly ITimeLimitedDataProtector _protector =
        provider.CreateProtector("PickleballCaptcha.VerificationToken.v1").ToTimeLimitedDataProtector();

    public string Issue(Guid sessionId) => _protector.Protect(sessionId.ToString(), Lifetime);

    /// <returns>The session ID, or null if the token is invalid, tampered with or expired.</returns>
    public Guid? Validate(string token)
    {
        try
        {
            return Guid.Parse(_protector.Unprotect(token));
        }
        catch (Exception e) when (e is CryptographicException or FormatException)
        {
            return null;
        }
    }
}
