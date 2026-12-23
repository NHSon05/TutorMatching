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
    /// <summary>Set when a paid request is closed: paid lessons not taught × unit price. The parties settle it themselves.</summary>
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

    public RequestStatusHistory AcceptInitial(Guid actor, Guid tutor, DateTimeOffset now, string? provinceName, string? districtName)
    {
        if (actor != tutor) throw new HireRuleException("forbidden");
        if (!CanAcceptInitial(actor, tutor)) throw new HireRuleException("state_conflict");
        FinalAgreement = new FinalAgreement(InitialTerms, actor, now, null, provinceName, districtName);
        AgreedPriceVnd = InitialTerms.PriceVnd;
        AcceptedAt = now.ToUniversalTime();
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
        string? provinceName, string? districtName)
    {
        if (actor != tutor && actor != RequesterUserId) throw new HireRuleException("forbidden");
        if (!CanAcceptProposal(actor, tutor, sequence)) throw new HireRuleException("state_conflict");
        var terms = LatestProposal!.Terms;
        if (terms.Validate(now, terms.Schedules, [terms.TeachingMode], true).Count != 0)
            throw new HireRuleException("availability_changed");
        FinalAgreement = new FinalAgreement(terms, actor, now, sequence, provinceName, districtName);
        AgreedPriceVnd = terms.PriceVnd;
        AcceptedAt = now.ToUniversalTime();
        return Transition("ACCEPTED", actor, null, now);
    }

    /// <summary>A course has a fixed number of lessons and is paid once, up front. Without one the class is open-ended:
    /// lessons are taught first and billed by the tutor, one at a time or several together.</summary>
    public bool BillsPerLesson => CourseId is null && !IsLegacy;

    public int PaidSessions => Payments.Where(p => p.StatusCode == "PAID").Sum(p => p.BillingSessions);

    /// <summary>Attended lessons of a per-lesson class not paid yet, including those on an open bill.</summary>
    public int UnpaidLessons(DateTimeOffset now) =>
        BillsPerLesson ? Math.Max(0, Sessions.Count(s => s.IsSettled(now)) - PaidSessions) : 0;

    // Attended lessons stay payable after the class is closed, so closing never writes off tuition.
    private bool AcceptsPayment => StatusCode == "ACCEPTED" || (BillsPerLesson && StatusCode is "CANCELLED" or "COMPLETED");

    // Later bills get their own reference so the tutor can tell the transfers apart.
    private string NextTransferReference()
    {
        var paid = Payments.Count(p => p.StatusCode == "PAID");
        return $"TM {Id.ToString("N")[..8].ToUpperInvariant()}" + (paid == 0 ? "" : $" L{paid + 1}");
    }

    /// <summary>A course is paid on the learner's initiative; per lesson the learner pays the bill the tutor issued.</summary>
    public bool CanPay(Guid actor) =>
        actor == RequesterUserId && PaymentMethodCode == "BANK_TRANSFER" && AcceptsPayment &&
        (PaymentStatusCode == "PENDING" || (!BillsPerLesson && PaymentStatusCode == "UNPAID"));

    /// <summary>Also true while a bill is open, so the tutor can show its QR again.</summary>
    public bool CanIssueBill(Guid actor, Guid tutor, DateTimeOffset now) =>
        actor == tutor && BillsPerLesson && PaymentMethodCode == "BANK_TRANSFER" && AcceptsPayment &&
        PaymentStatusCode != "AWAITING_CONFIRMATION" && UnpaidLessons(now) > 0;

    private int UnitPriceVnd
    {
        get
        {
            var unitPrice = AgreedPriceVnd ?? FinalAgreement?.Terms.PriceVnd ?? CurrentTerms.PriceVnd;
            return unitPrice > 0 ? unitPrice : throw new HireRuleException("invalid_terms");
        }
    }

    /// <summary>What a payment made now covers: every unpaid attended lesson, or the whole course.</summary>
    public (int UnitPriceVnd, int BillingSessions, int AmountVnd) CalculateBilling(DateTimeOffset now, int? explicitCourseSessionCount = null)
    {
        var billingSessions = BillsPerLesson ? UnpaidLessons(now) : PackageSessionCount(explicitCourseSessionCount);
        return (UnitPriceVnd, billingSessions, checked(UnitPriceVnd * billingSessions));
    }

    private int PackageSessionCount(int? explicitCourseSessionCount)
    {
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
        if (!AcceptsPayment || PaymentMethodCode != "BANK_TRANSFER") throw new HireRuleException("state_conflict");
        if (PaymentStatusCode == "AWAITING_CONFIRMATION") throw new HireRuleException("payment_unresolved");
        if (BillsPerLesson) throw new HireRuleException("bill_not_issued");
        if (PaymentStatusCode is not ("UNPAID" or "PENDING")) throw new HireRuleException("already_paid");
        return OpenTransfer(idempotencyKey, bankAccount, now, explicitCourseSessionCount);
    }

    /// <summary>The tutor bills every attended lesson not paid yet: right after one lesson, or once for several.</summary>
    public HirePayment IssueBill(Guid actor, Guid tutor, Guid idempotencyKey, TutorBankAccount? bankAccount, DateTimeOffset now)
    {
        if (actor != tutor || !BillsPerLesson) throw new HireRuleException("forbidden");
        if (!AcceptsPayment || PaymentMethodCode != "BANK_TRANSFER") throw new HireRuleException("state_conflict");
        if (PaymentStatusCode is "PENDING" or "AWAITING_CONFIRMATION") throw new HireRuleException("payment_unresolved");
        if (UnpaidLessons(now) == 0) throw new HireRuleException("nothing_to_bill");
        return OpenTransfer(idempotencyKey, bankAccount, now, null);
    }

    private HirePayment OpenTransfer(Guid idempotencyKey, TutorBankAccount? bankAccount, DateTimeOffset now, int? explicitCourseSessionCount)
    {
        if (bankAccount is null) throw new HireRuleException("tutor_bank_missing");
        var (unitPrice, billingSessions, amountVnd) = CalculateBilling(now, explicitCourseSessionCount);
        var utcNow = now.ToUniversalTime();
        var transferReference = NextTransferReference();

        var payment = new HirePayment
        {
            Id = Guid.NewGuid(),
            HireRequestId = Id,
            PayerUserId = RequesterUserId,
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
        if (!AcceptsPayment || payment.HireRequestId != Id ||
            PaymentStatusCode != "PENDING" || payment.StatusCode != "PENDING") throw new HireRuleException("state_conflict");

        payment.StatusCode = PaymentStatusCode = "AWAITING_CONFIRMATION";
        payment.UpdatedAt = now.ToUniversalTime();
        return Remark(actor, $"Học viên báo đã chuyển khoản {payment.AmountVnd:N0} VND", now);
    }

    public bool CanConfirmTransfer(Guid actor, Guid tutor) =>
        actor == tutor && AcceptsPayment && PaymentStatusCode == "AWAITING_CONFIRMATION";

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
        return Remark(actor, $"Gia sư đã nhận chuyển khoản {payment.BillingSessions} buổi ({payment.AmountVnd:N0} VND)", now);
    }

    public bool CanConfirmCash(Guid actor, Guid tutor, DateTimeOffset now) =>
        actor == tutor && PaymentMethodCode == "CASH" && AcceptsPayment &&
        (BillsPerLesson ? UnpaidLessons(now) > 0 : PaymentStatusCode != "PAID");

    /// <summary>The tutor received the fee in person, for the course or for every unpaid lesson: record a CASH receipt that is already paid.</summary>
    public (HirePayment Payment, RequestStatusHistory History) ConfirmCashPayment(
        Guid actor, Guid tutor, DateTimeOffset now, int? explicitCourseSessionCount = null)
    {
        if (actor != tutor) throw new HireRuleException("forbidden");
        if (!BillsPerLesson && PaymentStatusCode == "PAID") throw new HireRuleException("already_paid");
        if (BillsPerLesson && UnpaidLessons(now) == 0) throw new HireRuleException("nothing_to_bill");
        if (!CanConfirmCash(actor, tutor, now)) throw new HireRuleException("state_conflict");

        var (unitPrice, billingSessions, amountVnd) = CalculateBilling(now, explicitCourseSessionCount);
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
            TransferReference = NextTransferReference(),
            StatusCode = "PAID",
            PaidAt = utcNow,
            CreatedAt = utcNow,
            UpdatedAt = utcNow,
        };
        PaymentStatusCode = "PAID";
        PaidAt = utcNow;
        Payments.Add(payment);
        return (payment, Remark(actor, $"Gia sư đã nhận tiền mặt {billingSessions} buổi ({amountVnd:N0} VND)", now));
    }

    public bool CanAddSession(Guid actor, Guid tutor) =>
        actor == tutor && StatusCode == "ACCEPTED" && (BillsPerLesson || Sessions.Count < PaidSessions);

    /// <summary>The tutor puts the next lesson on the calendar, or records one that already took place.</summary>
    public void AddSession(Guid actor, Guid tutor, DateOnly date, TimeOnly startTime, DateTimeOffset now)
    {
        if (actor != tutor) throw new HireRuleException("forbidden");
        if (StatusCode != "ACCEPTED") throw new HireRuleException("state_conflict");
        if (LacksCoursePayment) throw new HireRuleException("payment_required");
        if (!CanAddSession(actor, tutor)) throw new HireRuleException("sessions_exhausted");
        // The price is per lesson of the agreed length, so the end time is not free to choose.
        var terms = FinalAgreement!.Terms;
        var endTime = startTime.AddMinutes(terms.DurationMinutes, out var wrappedDays);
        // The agreed start date is only a plan; the two may begin earlier, but not before the class existed.
        var acceptedOn = DateOnly.FromDateTime(HireSession.VietnamNow(FinalAgreement.AcceptedAt));
        if (date < acceptedOn || wrappedDays > 0) throw new HireRuleException("session_invalid");
        if (Sessions.Any(s => s.Date == date && s.StartTime < endTime && startTime < s.EndTime))
            throw new HireRuleException("session_overlap");
        Sessions.Add(new HireSession
        {
            Id = Guid.NewGuid(), HireRequestId = Id, Sequence = Sessions.Select(s => s.Sequence).DefaultIfEmpty().Max() + 1,
            Date = date, StartTime = startTime, EndTime = endTime,
        });
        UpdatedAt = now.ToUniversalTime();
    }

    public bool CanRemoveSession(HireSession session, Guid actor, Guid tutor) =>
        actor == tutor && StatusCode == "ACCEPTED" && session.StatusCode == "SCHEDULED";

    /// <summary>A lesson that will not take place gives its paid slot back; this is also how one is rescheduled.</summary>
    public void RemoveSession(Guid sessionId, Guid actor, Guid tutor, DateTimeOffset now)
    {
        if (actor != tutor) throw new HireRuleException("forbidden");
        var session = Session(sessionId);
        if (!CanRemoveSession(session, actor, tutor)) throw new HireRuleException("state_conflict");
        Sessions.Remove(session);
        UpdatedAt = now.ToUniversalTime();
    }

    public bool CanMarkTaught(HireSession session, Guid actor, Guid tutor, DateTimeOffset now) =>
        actor == tutor && StatusCode == "ACCEPTED" && !LacksCoursePayment &&
        session.StatusCode == "SCHEDULED" && session.HasStarted(now);

    public void MarkTaught(Guid sessionId, Guid actor, Guid tutor, DateTimeOffset now)
    {
        if (actor != tutor) throw new HireRuleException("forbidden");
        var session = Session(sessionId);
        if (StatusCode == "ACCEPTED" && LacksCoursePayment) throw new HireRuleException("payment_required");
        if (session.StatusCode == "SCHEDULED" && !session.HasStarted(now)) throw new HireRuleException("session_not_started");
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
    private bool LacksCoursePayment => !BillsPerLesson && !IsLegacy && PaidSessions == 0;
    public bool RequiresPaymentBeforeComplete(DateTimeOffset now) => LacksCoursePayment || UnpaidLessons(now) > 0;
    /// <summary>Completing needs at least one lesson, and none left open.</summary>
    public bool HasUnfinishedSessions(DateTimeOffset now) => !IsLegacy && (Sessions.Count == 0 || Sessions.Any(s => !s.IsSettled(now)));

    public RequestStatusHistory Cancel(Guid actor, Guid tutor, bool confirmed, string? reason, DateTimeOffset now)
    {
        if (actor != RequesterUserId && actor != tutor) throw new HireRuleException("forbidden");
        if (!CanCancel(actor, tutor)) throw new HireRuleException("state_conflict");
        ValidateClosing(confirmed, reason, StatusCode == "ACCEPTED");
        if (PaymentStatusCode == "AWAITING_CONFIRMATION") throw new HireRuleException("payment_unresolved");
        if (PaidSessions > 0 || (StatusCode == "ACCEPTED" && BillsPerLesson))
        {
            // The amount owed either way depends on which lessons took place, so open claims are settled first (at most 3 days).
            if (Sessions.Any(s => s.AwaitsLearner(now))) throw new HireRuleException("session_unconfirmed");
            // Otherwise a learner could cancel right after a lesson and avoid its fee before the tutor marks it.
            if (actor != tutor && Sessions.Any(s => s.AwaitsTutor(now))) throw new HireRuleException("session_unmarked");
            // A bill from when these classes were paid in advance must not outlive the class.
            if (PaymentStatusCode == "PENDING" && UnpaidLessons(now) == 0) PaymentStatusCode = "UNPAID";
            OweUnusedLessons();
        }
        CancelReason = reason?.Trim();
        return Transition("CANCELLED", actor, CancelReason, now);
    }

    public RequestStatusHistory Complete(Guid actor, Guid tutor, bool confirmed, string? reason, DateTimeOffset now)
    {
        if (actor != RequesterUserId && actor != tutor) throw new HireRuleException("forbidden");
        if (!CanComplete(actor, tutor)) throw new HireRuleException("state_conflict");
        if (RequiresPaymentBeforeComplete(now)) throw new HireRuleException("payment_required");
        if (PaymentStatusCode == "AWAITING_CONFIRMATION") throw new HireRuleException("payment_unresolved");
        if (HasUnfinishedSessions(now)) throw new HireRuleException("sessions_incomplete");
        ValidateClosing(confirmed, reason, false);
        OweUnusedLessons();
        CompletedAt = now.ToUniversalTime();
        return Transition("COMPLETED", actor, reason?.Trim(), now);
    }

    private void OweUnusedLessons()
    {
        var unused = PaidSessions - Sessions.Count(s => s.StatusCode != "SCHEDULED");
        if (unused <= 0) return;
        RefundAmountVnd = checked(UnitPriceVnd * unused);
        PaymentStatusCode = "REFUND_PENDING";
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
