using System.IO.Compression;
using TutorMatching.Application.Tutors;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Exceptions;

namespace TutorMatching.Infrastructure.Tutors;

public sealed class CvFileInspector : ICvFileInspector
{
    private const string DocxMediaType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    private const int MaximumDocxEntries = 1000;
    private const long MaximumDocxExpandedBytes = 50 * 1024 * 1024;

    public CvFileInspection Inspect(byte[] content)
    {
        if (content.Length == 0) return Fail(CvFileError.Empty);
        if (content.Length > ICvFileInspector.MaximumBytes) return Fail(CvFileError.TooLarge);

        ReadOnlySpan<byte> bytes = content;
        if (bytes.StartsWith("%PDF-"u8)) return InspectPdf(content);
        if (bytes.StartsWith("PK\u0003\u0004"u8)) return InspectDocx(content);
        if (bytes.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF])) return Accept(content, "image/jpeg");
        if (bytes.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return Accept(content, "image/png");
        if (bytes.Length >= 12 && bytes.StartsWith("RIFF"u8) && bytes[8..12].SequenceEqual("WEBP"u8)) return Accept(content, "image/webp");
        return Fail(CvFileError.UnsupportedType);
    }

    private static CvFileInspection InspectPdf(byte[] content)
    {
        try
        {
            using var document = PdfDocument.Open(content);
            return document.NumberOfPages switch
            {
                < 1 => Fail(CvFileError.Unreadable),
                > ICvFileInspector.MaximumPdfPages => Fail(CvFileError.TooManyPages),
                _ => Accept(content, "application/pdf")
            };
        }
        catch (PdfDocumentEncryptedException)
        {
            return Fail(CvFileError.PasswordProtected);
        }
        catch (Exception)
        {
            // The parser throws many exception types on damaged input; all of them mean the same to the user.
            return Fail(CvFileError.Unreadable);
        }
    }

    private static CvFileInspection InspectDocx(byte[] content)
    {
        try
        {
            using var archive = new ZipArchive(new MemoryStream(content), ZipArchiveMode.Read);
            if (archive.GetEntry("word/document.xml") is null) return Fail(CvFileError.UnsupportedType);
            if (archive.Entries.Count > MaximumDocxEntries) return Fail(CvFileError.TooLarge);

            // Sizes in the ZIP header can lie, so count the bytes that really come out.
            var buffer = new byte[81920];
            long expanded = 0;
            foreach (var entry in archive.Entries)
            {
                using var stream = entry.Open();
                int read;
                while ((read = stream.Read(buffer)) > 0)
                {
                    expanded += read;
                    if (expanded > MaximumDocxExpandedBytes) return Fail(CvFileError.TooLarge);
                }
            }
            return Accept(content, DocxMediaType);
        }
        catch (Exception exception) when (exception is InvalidDataException or IOException or NotSupportedException)
        {
            return Fail(CvFileError.Unreadable);
        }
    }

    private static CvFileInspection Accept(byte[] content, string mediaType) => new(new CvFile(content, mediaType), null);

    private static CvFileInspection Fail(CvFileError error) => new(null, error);
}
