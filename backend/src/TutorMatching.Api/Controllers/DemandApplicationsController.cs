using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TutorMatching.Application.Abstractions;
using TutorMatching.Application.Tutors;
using TutorMatching.Domain.Content;

namespace TutorMatching.Api.Controllers;

public sealed record ApplyToDemandRequest([StringLength(DemandApplication.MaxMessageLength)] string? Message);

[ApiController]
[ProducesResponseType(typeof(ProblemDetails), 401, "application/problem+json")]
[ProducesResponseType(typeof(ProblemDetails), 403, "application/problem+json")]
public sealed class DemandApplicationsController(IDemandApplicationService applications, ICurrentUser currentUser) : ControllerBase
{
    [HttpPost("tutors/me/matched-posts/{demandPostId:guid}/application"), Authorize(Policy = "TUTOR")]
    [ProducesResponseType(204)]
    [ProducesResponseType(typeof(ProblemDetails), 422, "application/problem+json")]
    [ProducesResponseType(typeof(ProblemDetails), 404, "application/problem+json")]
    [ProducesResponseType(typeof(ProblemDetails), 409, "application/problem+json")]
    public async Task<IActionResult> Apply(Guid demandPostId, ApplyToDemandRequest request, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        return await applications.ApplyAsync(currentUser.UserId!.Value, demandPostId, request.Message, ct) switch
        {
            ApplyToDemandOutcome.Applied => NoContent(),
            ApplyToDemandOutcome.AlreadyApplied => Problem(statusCode: 409, title: "Bạn đã ứng tuyển vào nhu cầu này."),
            _ => Problem(statusCode: 404, title: "Nhu cầu này đã hết hạn hoặc không dành cho hồ sơ của bạn."),
        };
    }

    [HttpGet("tutor-demands/mine"), Authorize(Roles = "LEARNER")]
    [ProducesResponseType(typeof(MyDemandPostPage), 200, "application/json")]
    public async Task<IActionResult> Mine(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        return Ok(await applications.MineAsync(currentUser.UserId!.Value, ct));
    }
}
