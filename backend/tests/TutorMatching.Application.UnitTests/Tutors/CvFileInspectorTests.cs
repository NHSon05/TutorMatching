using System.IO.Compression;
using System.Text;
using TutorMatching.Application.Tutors;
using TutorMatching.Infrastructure.Tutors;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Writer;

namespace TutorMatching.Application.UnitTests.Tutors;

public sealed class CvFileInspectorTests
{
    private readonly CvFileInspector inspector = new();

    [Theory]
    [InlineData("FFD8FFE000104A46", "image/jpeg")]
    [InlineData("89504E470D0A1A0A0000", "image/png")]
    [InlineData("524946461000000057454250", "image/webp")]
    public void Images_AreRecognisedByTheirBytes(string hex, string mediaType) =>
        AssertAccepted(Convert.FromHexString(hex), mediaType);

    [Fact]
    public void Pdf_WithFivePages_IsAccepted() => AssertAccepted(Pdf(5), "application/pdf");

    [Fact]
    public void Docx_IsAccepted() =>
        AssertAccepted(Zip(("[Content_Types].xml", 10), ("word/document.xml", 10)),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document");

    [Fact]
    public void Pdf_WithSixPages_IsRejected() => AssertRejected(Pdf(6), CvFileError.TooManyPages);

    [Fact]
    public void Pdf_WithPassword_IsRejected() => AssertRejected(EncryptedPdf(), CvFileError.PasswordProtected);

    [Fact]
    public void Pdf_ThatIsDamaged_IsRejected() =>
        AssertRejected("%PDF-1.7 not really a document"u8.ToArray(), CvFileError.Unreadable);

    [Fact]
    public void Zip_ThatIsDamaged_IsRejected() =>
        AssertRejected([.. "PK\u0003\u0004"u8, 1, 2, 3], CvFileError.Unreadable);

    [Fact]
    public void Zip_ThatIsNotWord_IsRejected() => AssertRejected(Zip(("xl/workbook.xml", 10)), CvFileError.UnsupportedType);

    [Fact]
    public void Docx_ThatExpandsTooFar_IsRejected()
    {
        var bomb = Zip(("word/document.xml", 10), ("word/media/image1.bmp", 51 * 1024 * 1024));

        Assert.True(bomb.Length < ICvFileInspector.MaximumBytes);
        AssertRejected(bomb, CvFileError.TooLarge);
    }

    [Theory]
    [InlineData("<script>alert(1)</script>")]
    [InlineData("MZ this is a program")]
    [InlineData("RIFF....WAVE")]
    [InlineData("%PD")]
    public void OtherContent_IsRejected(string text) =>
        AssertRejected(Encoding.ASCII.GetBytes(text), CvFileError.UnsupportedType);

    [Fact]
    public void EmptyAndOversizedFiles_AreRejected()
    {
        AssertRejected([], CvFileError.Empty);
        AssertRejected(new byte[ICvFileInspector.MaximumBytes + 1], CvFileError.TooLarge);
    }

    private void AssertAccepted(byte[] content, string mediaType)
    {
        var result = inspector.Inspect(content);
        Assert.Null(result.Error);
        Assert.Equal(mediaType, result.File!.MediaType);
        Assert.Same(content, result.File.Content);
    }

    private void AssertRejected(byte[] content, CvFileError error) =>
        Assert.Equal(new CvFileInspection(null, error), inspector.Inspect(content));

    private static byte[] Pdf(int pages)
    {
        var builder = new PdfDocumentBuilder();
        for (var i = 0; i < pages; i++) builder.AddPage(PageSize.A4);
        return builder.Build();
    }

    // Standard security handler whose stored password hashes match no password, so opening needs one.
    private static byte[] EncryptedPdf()
    {
        var hash = new string('A', 64);
        string[] objects =
        [
            "<</Type/Catalog/Pages 2 0 R>>",
            "<</Type/Pages/Kids[3 0 R]/Count 1>>",
            "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>",
            $"<</Filter/Standard/V 2/R 3/Length 128/P -4/O<{hash}>/U<{hash}>>>"
        ];
        var pdf = new StringBuilder("%PDF-1.4\n");
        var offsets = new List<int>();
        for (var i = 0; i < objects.Length; i++)
        {
            offsets.Add(pdf.Length);
            pdf.Append($"{i + 1} 0 obj\n{objects[i]}\nendobj\n");
        }
        var xref = pdf.Length;
        pdf.Append("xref\n0 5\n0000000000 65535 f \n");
        foreach (var offset in offsets) pdf.Append($"{offset:D10} 00000 n \n");
        var id = new string('B', 32);
        pdf.Append($"trailer\n<</Size 5/Root 1 0 R/Encrypt 4 0 R/ID[<{id}><{id}>]>>\nstartxref\n{xref}\n%%EOF");
        return Encoding.ASCII.GetBytes(pdf.ToString());
    }

    private static byte[] Zip(params (string Name, int Size)[] entries)
    {
        using var output = new MemoryStream();
        using (var archive = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var (name, size) in entries)
            {
                using var stream = archive.CreateEntry(name).Open();
                stream.Write(new byte[size]);
            }
        }
        return output.ToArray();
    }
}
