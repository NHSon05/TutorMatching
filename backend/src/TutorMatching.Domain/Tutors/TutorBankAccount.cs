namespace TutorMatching.Domain.Tutors;

/// <summary>Where learners transfer tuition. Only the tutor and learners paying them may see it.</summary>
public sealed record TutorBankAccount(string BankCode, string AccountNumber, string AccountName)
{
    public string QrUrl(int amountVnd, string reference) =>
        $"https://img.vietqr.io/image/{BankCode}-{AccountNumber}-compact2.png?amount={amountVnd}" +
        $"&addInfo={Uri.EscapeDataString(reference)}&accountName={Uri.EscapeDataString(AccountName)}";
}
