using System.Collections.Immutable;
using TutorMatching.Domain.Catalog;
using TutorMatching.Domain.Courses;
using TutorMatching.Domain.Locations;
using TutorMatching.Domain.Tutors;

namespace TutorMatching.Domain.Hiring;

public sealed class HireRequest
{
    public Guid Id { get; set; }
    public Guid Version { get; set; } = Guid.NewGuid();
    public bool IsLegacy { get; set; }
    public int? ListedPriceVnd { get; set; }
    public int LatestProposalSequence { get; set; }
    public int NextEventSequence { get; set; } = 1;
    public HireTerms InitialTerms { get; set; } = null!;
    public FinalAgreement? FinalAgreement { get; set; }
    public Guid RequesterUserId { get; set; }
    public Guid TutorProfileId { get; set; }
    public Guid SubjectId { get; set; }
    public Guid? CourseId { get; set; }
    public DateOnly StartDate { get; set; }
    public int SessionsPerWeek { get; set; }
    public int DurationMinutes { get; set; }
    public string TeachingModeCode { get; set; } = "ONLINE";
    public string? ProvinceCode { get; set; }
    public string? DistrictCode { get; set; }
    public string? LocationDetail { get; set; }
    public int ProposedPriceVnd { get; set; }
    public int? AgreedPriceVnd { get; set; }
    public string StatusCode { get; set; } = "PENDING";
    public string PaymentStatusCode { get; set; } = "UNPAID";
    /// <summary>BANK_TRANSFER (learner pays via VietQR) or CASH (tutor confirms receipt in person).</summary>
    public string PaymentMethodCode { get; set; } = "BANK_TRANSFER";
    public string? Note { get; set; }
    public string? CancelReason { get; set; }
    public DateTimeOffset? AcceptedAt { get; set; }
    public DateTimeOffset? PaidAt { get; set; }
    /// <summary>Set when a paid request is cancelled: lessons not taught × unit price. The parties settle it themselves.</summary>
    public int? RefundAmountVnd { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public TutorProfile? TutorProfile { get; set; }
    public Subject? Subject { get; set; }
    public Course? Course { get; set; }
    public Province? Province { get; set; }
    public District? District { get; set; }
    public HireReview? Review { get; set; }

    public bool CanRespond(Guid actor, Guid tutor) => actor == tutor && StatusCode is "PENDING" or "NEGOTIATING";
    public bool CanAcceptInitial(Guid actor, Guid tutor) => CanRespond(actor, tutor) && LatestProposalSequence == 0 && FinalAgreement is null;

    public RequestStatusHistory AcceptInitial(Guid actor, Guid tutor, DateTimeOffset now, string? provinceName, string? districtName,
        int? courseSessionCount = null)
    {
        if (actor != tutor) throw new HireRuleException("forbidden");
        if (!CanAcceptInitial(actor, tutor)) throw new HireRuleException("state_conflict");
        FinalAgreement = new FinalAgreement(InitialTerms, actor, now, null, provinceName, districtName);
        AgreedPriceVnd = InitialTerms.PriceVnd;
        AcceptedAt = now.ToUniversalTime();
        PlanSessions(BillingSessionCount(courseSessionCount));
        return Transition("ACCEPTED", actor, null, now);
    }

    public RequestStatusHistory Reject(Guid actor, Guid tutor, string? reason, DateTimeOffset now)
    {
        if (actor != tutor) throw new HireRuleException("forbidden");
        if (!CanRespond(actor, tutor)) throw new HireRuleException("state_conflict");
        if (!HireTerms.ValidReason(reason)) throw new HireRuleException("invalid_reason");
        return Transition("REJECTED", actor, reason!.Trim(), now);
    }

    public Negotiation? LatestProposal => Negotiations.OrderByDescending(p => p.Sequence).FirstOrDefault();
    public HireTerms CurrentTerms => LatestProposal?.Terms ?? InitialTerms;
    public bool CanPropose(Guid actor, Guid tutor) => (actor == tutor || actor == RequesterUserId) &&
        StatusCode is "PENDING" or "NEGOTIATING" && FinalAgreement is null;
    public bool CanAcceptProposal(Guid actor, Guid tutor, int sequence) => CanPropose(actor, tutor) &&
        StatusCode == "NEGOTIATING" && LatestProposal is { } latest && latest.Sequence == sequence &&
        LatestProposalSequence == sequence && latest.SenderUserId != actor;

    public (Negotiation Proposal, RequestStatusHistory History) Propose(Guid actor, Guid tutor,
        int? price, IEnumerable<WeeklyWindow>? schedules, string? note, DateTimeOffset now)
    {
        if (actor != tutor && actor != RequesterUserId) throw new HireRuleException("forbidden");
        if (!CanPropose(actor, tutor)) throw new HireRuleException("state_conflict");
        var current = CurrentTerms;
        var terms = current with { PriceVnd = price ?? current.PriceVnd,
            Schedules = (schedules ?? current.Schedules).OrderBy(w => w.DayOfWeek).ThenBy(w => w.StartTime).ThenBy(w => w.EndTime).ToImmutableArray() };
        if (!HireTerms.ValidNote(note) || terms.Validate(now, terms.Schedules, [terms.TeachingMode], true).Count != 0)
            throw new HireRuleException("invalid_terms");
        if (terms.PriceVnd == current.PriceVnd && terms.Schedules.SequenceEqual(current.Schedules.OrderBy(w => w.DayOfWeek).ThenBy(w => w.StartTime).ThenBy(w => w.EndTime)))
            throw new HireRuleException("unchanged_terms");
        var proposal = new Negotiation { Id = Guid.NewGuid(), HireRequestId = Id, SenderUserId = actor,
            Terms = terms, ProposedPriceVnd = terms.PriceVnd, Note = note?.Trim(), CreatedAt = now.ToUniversalTime() };
        foreach (var window in terms.Schedules)
            proposal.Schedules.Add(new NegotiationSchedule { Id = Guid.NewGuid(), NegotiationId = proposal.Id,
                DayOfWeek = window.DayOfWeek, StartTime = window.StartTime, EndTime = window.EndTime });
        return (proposal, Transition("NEGOTIATING", actor, null, now));
    }

    public RequestStatusHistory AcceptProposal(Guid actor, Guid tutor, int sequence, DateTimeOffset now,
        string? provinceName, string? districtName, int? courseSessionCount = null)
    {
        if (actor != tutor && actor != RequesterUserId) throw new HireRuleException("forbidden");
        if (!CanAcceptProposal(actor, tutor, sequence)) throw new HireRuleException("state_conflict");
        var terms = LatestProposal!.Terms;
        if (terms.Validate(now, terms.Schedules, [terms.TeachingMode], true).Count != 0)
            throw new HireRuleException("availability_changed");
        FinalAgreement = new FinalAgreement(terms, actor, now, sequence, provinceName, districtName);
        AgreedPriceVnd = terms.PriceVnd;
        AcceptedAt = now.ToUniversalTime();
        PlanSessions(BillingSessionCount(courseSessionCount));
        return Transition("ACCEPTED", actor, null, now);
    }

    private void PlanSessions(int count)
    {
        if (Sessions.Count > 0 || FinalAgreement is null) return;
        foreach (var session in HireSession.Plan(Id, FinalAgreement.Terms, count)) Sessions.Add(session);
    }

    public bool CanPay(Guid actor) =>
        actor == RequesterUserId &&
        PaymentMethodCode == "BANK_TRANSFER" &&
        StatusCode == "ACCEPTED" &&
        PaymentStatusCode is "UNPAID" or "PENDING";

    public (int UnitPriceVnd, int BillingSessions, int AmountVnd) CalculatePackageBilling(int? explicitCourseSessionCount = null)
    {
        var unitPrice = AgreedPriceVnd ?? FinalAgreement?.Terms.PriceVnd ?? CurrentTerms.PriceVnd;
        if (unitPrice <= 0)
        {
            throw new HireRuleException("invalid_terms");
        }

        var billingSessions = BillingSessionCount(explicitCourseSessionCount);
        var amountVnd = checked(unitPrice * billingSessions);

        return (unitPrice, billingSessions, amountVnd);
    }

    // Once lessons are dated they are what is billed; later course edits must not change the price.
    private int BillingSessionCount(int? explicitCourseSessionCount)
    {
        if (Sessions.Count > 0) return Sessions.Count;
        var courseSessions = explicitCourseSessionCount ?? Course?.SessionCount;
        if (courseSessions is > 0) return courseSessions.Value;
        var sessionsPerWeek = FinalAgreement?.Terms.SessionsPerWeek is > 0
            ? FinalAgreement.Terms.SessionsPerWeek
            : (SessionsPerWeek > 0 ? SessionsPerWeek : InitialTerms.SessionsPerWeek);
        return Math.Max(1, sessionsPerWeek) * 4;
    }

    public HirePayment InitiatePayment(
        Guid actor,
        Guid idempotencyKey,
        TutorBankAccount? bankAccount,
        DateTimeOffset now,
        int? explicitCourseSessionCount = null)
    {
        if (actor != RequesterUserId) throw new HireRuleException("forbidden");
        if (StatusCode != "ACCEPTED" || PaymentMethodCode != "BANK_TRANSFER") throw new HireRuleException("state_conflict");
        if (PaymentStatusCode == "PAID") throw new HireRuleException("already_paid");
        if (PaymentStatusCode == "AWAITING_CONFIRMATION") throw new HireRuleException("payment_unresolved");
        if (bankAccount is null) throw new HireRuleException("tutor_bank_missing");

        var (unitPrice, billingSessions, amountVnd) = CalculatePackageBilling(explicitCourseSessionCount);
        var utcNow = now.ToUniversalTime();
        var shortRef = Id.ToString("N")[..8].ToUpperInvariant();
        var transferReference = $"TM {shortRef}";

        var payment = new HirePayment
        {
            Id = Guid.NewGuid(),
            HireRequestId = Id,
            PayerUserId = actor,
            IdempotencyKey = idempotencyKey,
            UnitPriceVnd = unitPrice,
            BillingSessions = billingSessions,
            AmountVnd = amountVnd,
            ProviderCode = "VIETQR",
            TransferReference = transferReference,
            QrPayload = bankAccount.QrUrl(amountVnd, transferReference),
            StatusCode = "PENDING",
            CreatedAt = utcNow,
            UpdatedAt = utcNow,
        };

        PaymentStatusCode = "PENDING";
        UpdatedAt = utcNow;
        Payments.Add(payment);
        return payment;
    }

    /// <summary>The learner says the transfer was sent. Only the tutor, who can see the money, may mark it paid.</summary>
    public RequestStatusHistory ReportTransfer(HirePayment payment, Guid actor, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(payment);
        if (actor != RequesterUserId) throw new HireRuleException("forbidden");
        if (PaymentStatusCode == "PAID") throw new HireRuleException("already_paid");
        if (StatusCode != "ACCEPTED" || payment.HireRequestId != Id ||
            PaymentStatusCode != "PENDING" || payment.StatusCode != "PENDING") throw new HireRuleException("state_conflict");

        payment.StatusCode = PaymentStatusCode = "AWAITING_CONFIRMATION";
        payment.UpdatedAt = now.ToUniversalTime();
        return Remark(actor, $"Học viên báo đã chuyển khoản {payment.AmountVnd:N0} VND", now);
    }

    public bool CanConfirmTransfer(Guid actor, Guid tutor) =>
        actor == tutor && StatusCode == "ACCEPTED" && PaymentStatusCode == "AWAITING_CONFIRMATION";

    /// <summary>The tutor checked their bank account: received → PAID, otherwise the learner can pay again.</summary>
    public RequestStatusHistory ResolveTransfer(HirePayment payment, Guid actor, Guid tutor, bool received, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(payment);
        if (actor != tutor) throw new HireRuleException("forbidden");
        if (PaymentStatusCode == "PAID") throw new HireRuleException("already_paid");
        if (!CanConfirmTransfer(actor, tutor) || payment.HireRequestId != Id || payment.StatusCode != "AWAITING_CONFIRMATION")
            throw new HireRuleException("state_conflict");

        payment.UpdatedAt = now.ToUniversalTime();
        if (!received)
        {
            payment.StatusCode = PaymentStatusCode = "PENDING";
            return Remark(actor, "Gia sư báo chưa nhận được tiền chuyển khoản", now);
        }
        payment.StatusCode = PaymentStatusCode = "PAID";
        payment.PaidAt = PaidAt = now.ToUniversalTime();
        PlanSessions(payment.BillingSessions); // Requests accepted before lessons were tracked have none yet.
        return Remark(actor, $"Gia sư đã nhận chuyển khoản gói {payment.BillingSessions} buổi ({payment.AmountVnd:N0} VND)", now);
    }

    public bool CanConfirmCash(Guid actor, Guid tutor) =>
        actor == tutor && PaymentMethodCode == "CASH" && StatusCode == "ACCEPTED" && PaymentStatusCode != "PAID";

    /// <summary>The tutor received the package fee in person: record a CASH receipt that is already paid.</summary>
    public (HirePayment Payment, RequestStatusHistory History) ConfirmCashPayment(
        Guid actor, Guid tutor, DateTimeOffset now, int? explicitCourseSessionCount = null)
    {
        if (actor != tutor) throw new HireRuleException("forbidden");
        if (PaymentStatusCode == "PAID") throw new HireRuleException("already_paid");
        if (!CanConfirmCash(actor, tutor)) throw new HireRuleException("state_conflict");

        var (unitPrice, billingSessions, amountVnd) = CalculatePackageBilling(explicitCourseSessionCount);
        var utcNow = now.ToUniversalTime();
        var payment = new HirePayment
        {
            Id = Guid.NewGuid(),
            HireRequestId = Id,
            PayerUserId = RequesterUserId,
            IdempotencyKey = Guid.NewGuid(),
            UnitPriceVnd = unitPrice,
            BillingSessions = billingSessions,
            AmountVnd = amountVnd,
            ProviderCode = "CASH",
            TransferReference = $"TM {Id.ToString("N")[..8].ToUpperInvariant()}",
            StatusCode = "PAID",
            PaidAt = utcNow,
            CreatedAt = utcNow,
            UpdatedAt = utcNow,
        };
        PaymentStatusCode = "PAID";
        PaidAt = utcNow;
        Payments.Add(payment);
        PlanSessions(billingSessions);
        return (payment, Remark(actor, $"Gia sư đã nhận tiền mặt gói {billingSessions} buổi ({amountVnd:N0} VND)", now));
    }

    public bool CanMarkTaught(HireSession session, Guid actor, Guid tutor, DateTimeOffset now) =>
        actor == tutor && StatusCode == "ACCEPTED" && !RequiresPaymentBeforeComplete &&
        session.StatusCode == "SCHEDULED" && session.HasEnded(now);

    public void MarkTaught(Guid sessionId, Guid actor, Guid tutor, DateTimeOffset now)
    {
        if (actor != tutor) throw new HireRuleException("forbidden");
        var session = Session(sessionId);
        if (StatusCode == "ACCEPTED" && RequiresPaymentBeforeComplete) throw new HireRuleException("payment_required");
        if (session.StatusCode == "SCHEDULED" && !session.HasEnded(now)) throw new HireRuleException("session_not_ended");
        if (!CanMarkTaught(session, actor, tutor, now)) throw new HireRuleException("state_conflict");
        session.StatusCode = "TAUGHT";
        session.TaughtAt = UpdatedAt = now.ToUniversalTime();
    }

    public bool CanConfirmSession(HireSession session, Guid actor, DateTimeOffset now) =>
        actor == RequesterUserId && StatusCode == "ACCEPTED" && session.AwaitsLearner(now);

    /// <summary>The learner agrees the lesson took place, or disputes it and returns it to SCHEDULED.</summary>
    public void ConfirmSession(Guid sessionId, Guid actor, bool attended, DateTimeOffset now)
    {
        if (actor != RequesterUserId) throw new HireRuleException("forbidden");
        var session = Session(sessionId);
        if (!CanConfirmSession(session, actor, now)) throw new HireRuleException("state_conflict");
        UpdatedAt = now.ToUniversalTime();
        session.StatusCode = attended ? "CONFIRMED" : "SCHEDULED";
        session.ConfirmedAt = attended ? UpdatedAt : null;
        if (!attended) session.TaughtAt = null;
    }

    private HireSession Session(Guid id) =>
        Sessions.SingleOrDefault(s => s.Id == id) ?? throw new HireRuleException("not_found");

    public bool CanConfirmRefund(Guid actor) => actor == RequesterUserId && PaymentStatusCode == "REFUND_PENDING";

    public RequestStatusHistory ConfirmRefund(Guid actor, DateTimeOffset now)
    {
        if (actor != RequesterUserId) throw new HireRuleException("forbidden");
        if (!CanConfirmRefund(actor)) throw new HireRuleException("state_conflict");
        PaymentStatusCode = "REFUNDED";
        return Remark(actor, $"Học viên đã nhận hoàn {RefundAmountVnd:N0} VND", now);
    }

    public bool CanCancel(Guid actor, Guid tutor) =>
        (actor == RequesterUserId && StatusCode is "PENDING" or "NEGOTIATING") ||
        ((actor == RequesterUserId || actor == tutor) && StatusCode == "ACCEPTED");
    public bool CanComplete(Guid actor, Guid tutor) =>
        (actor == RequesterUserId || actor == tutor) && StatusCode == "ACCEPTED";
    public bool RequiresPaymentBeforeComplete => !IsLegacy && PaymentStatusCode != "PAID";
    public bool HasUnfinishedSessions(DateTimeOffset now) => !IsLegacy && Sessions.Any(s => !s.IsSettled(now));

    public RequestStatusHistory Cancel(Guid actor, Guid tutor, bool confirmed, string? reason, DateTimeOffset now)
    {
        if (actor != RequesterUserId && actor != tutor) throw new HireRuleException("forbidden");
        if (!CanCancel(actor, tutor)) throw new HireRuleException("state_conflict");
        ValidateClosing(confirmed, reason, StatusCode == "ACCEPTED");
        if (PaymentStatusCode == "AWAITING_CONFIRMATION") throw new HireRuleException("payment_unresolved");
        if (PaymentStatusCode == "PAID" && Sessions.Count > 0)
        {
            // The refund depends on which lessons took place, so open claims are settled first (at most 3 days).
            if (Sessions.Any(s => s.AwaitsLearner(now))) throw new HireRuleException("session_unconfirmed");
            RefundAmountVnd = CalculatePackageBilling().UnitPriceVnd * Sessions.Count(s => s.StatusCode == "SCHEDULED");
            if (RefundAmountVnd > 0) PaymentStatusCode = "REFUND_PENDING";
        }
        CancelReason = reason?.Trim();
        return Transition("CANCELLED", actor, CancelReason, now);
    }

    public RequestStatusHistory Complete(Guid actor, Guid tutor, bool confirmed, string? reason, DateTimeOffset now)
    {
        if (actor != RequesterUserId && actor != tutor) throw new HireRuleException("forbidden");
        if (!CanComplete(actor, tutor)) throw new HireRuleException("state_conflict");
        if (RequiresPaymentBeforeComplete) throw new HireRuleException("payment_required");
        if (HasUnfinishedSessions(now)) throw new HireRuleException("sessions_incomplete");
        ValidateClosing(confirmed, reason, false);
        CompletedAt = now.ToUniversalTime();
        return Transition("COMPLETED", actor, reason?.Trim(), now);
    }

    private static void ValidateClosing(bool confirmed, string? reason, bool reasonRequired)
    {
        if (!confirmed) throw new HireRuleException("confirmation_required");
        if ((reasonRequired || reason is not null) && !HireTerms.ValidReason(reason))
            throw new HireRuleException("invalid_reason");
    }

    /// <summary>A history entry that leaves the request status unchanged.</summary>
    private RequestStatusHistory Remark(Guid actor, string reason, DateTimeOffset now) => Transition(StatusCode, actor, reason, now);

    private RequestStatusHistory Transition(string status, Guid actor, string? reason, DateTimeOffset now)
    {
        var history = new RequestStatusHistory
        {
            Id = Guid.NewGuid(),
            HireRequestId = Id,
            ActorUserId = actor,
            FromStatusCode = StatusCode,
            ToStatusCode = status,
            Reason = reason,
            CreatedAt = now.ToUniversalTime()
        };
        StatusCode = status;
        UpdatedAt = now.ToUniversalTime();
        return history;
    }

    public ICollection<RequestSchedule> Schedules { get; set; } = [];
    public ICollection<Negotiation> Negotiations { get; set; } = [];
    public ICollection<RequestStatusHistory> StatusHistories { get; set; } = [];
    public ICollection<HirePayment> Payments { get; set; } = [];
    public ICollection<HireSession> Sessions { get; set; } = [];
}
