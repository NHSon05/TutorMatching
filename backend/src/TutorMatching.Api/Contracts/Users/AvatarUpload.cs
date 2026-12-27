namespace TutorMatching.Api.Contracts.Users;

internal static class AvatarUpload
{
    /// <summary>Why the photo cannot be accepted, or null when it can.</summary>
    public static string? Validate(IFormFile? file)
    {
        if (file is null || file.Length == 0) return "File không hợp lệ hoặc rỗng.";
        if (file.Length > 5 * 1024 * 1024) return "Dung lượng ảnh đại diện không được vượt quá 5MB.";
        return Path.GetExtension(file.FileName).ToLowerInvariant() is ".jpg" or ".jpeg" or ".png" or ".webp"
            ? null
            : "Định dạng ảnh không được hỗ trợ (chỉ chấp nhận JPG, PNG, WEBP).";
    }
}
