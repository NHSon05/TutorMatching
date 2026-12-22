using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TutorMatching.Application.Abstractions;
using TutorMatching.Application.Tutors;

namespace TutorMatching.Api.Controllers;

public sealed record SaveBankAccountRequest(
    [Required, RegularExpression("^[A-Za-z0-9]{2,20}$")] string BankCode,
    [Required, RegularExpression("^[A-Za-z0-9]{4,19}$")] string AccountNumber,
    [Required, RegularExpression(@"^(?=.*\S).{2,100}$")] string AccountName);

public sealed record BankAccountResponse(TutorBankAccountDto? Account);

[ApiController, Authorize(Roles = "TUTOR"), Route("tutor")]
[ProducesResponseType(typeof(ProblemDetails), 401, "application/problem+json")]
[ProducesResponseType(typeof(ProblemDetails), 403, "application/problem+json")]
public sealed class TutorWorkspaceController(ITutorWorkspaceService workspace, ICurrentUser currentUser) : ControllerBase
{
    [HttpGet("overview")]
    [ProducesResponseType(typeof(TutorOverviewDto), 200, "application/json")]
    public async Task<IActionResult> Overview(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        return Ok(await workspace.OverviewAsync(currentUser.UserId!.Value, ct));
    }

    [HttpGet("bank-account")]
    [ProducesResponseType(typeof(BankAccountResponse), 200, "application/json")]
    public async Task<IActionResult> BankAccount(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        return Ok(new BankAccountResponse(await workspace.BankAccountAsync(currentUser.UserId!.Value, ct)));
    }

    [HttpPut("bank-account")]
    [ProducesResponseType(204)]
    [ProducesResponseType(typeof(ProblemDetails), 422, "application/problem+json")]
    [ProducesResponseType(typeof(ProblemDetails), 404, "application/problem+json")]
    public async Task<IActionResult> SaveBankAccount(SaveBankAccountRequest request, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        return await workspace.SaveBankAccountAsync(currentUser.UserId!.Value,
            new TutorBankAccountDto(request.BankCode, request.AccountNumber, request.AccountName.Trim()), ct)
            ? NoContent()
            : Problem(statusCode: 404, title: "Hãy tạo hồ sơ gia sư trước khi khai báo tài khoản nhận học phí.");
    }
}
