namespace TutorMatching.Domain.Tutors;

public sealed class TutorProfile
{
    public Guid Id { get; set; }
    public Guid Version { get; set; } = Guid.NewGuid();
    public string NormalizedDisplayName { get; set; } = string.Empty;

    public Guid UserId { get; set; }

    public TutorProfileStatus Status { get; set; } = TutorProfileStatus.DRAFT;
    public int CurrentStep { get; set; } = 1;

    // Step 1: About (Subjects, Languages, Levels)
    public List<string> Subjects { get; set; } = [];
    public List<string> Languages { get; set; } = [];
    public List<string> TeachingLevels { get; set; } = [];

    // Step 2: Profile photo
    public string? AvatarUrl { get; set; }

    // Step 3: Certifications
    public bool HasCertifications { get; set; }
    public List<TutorCertification> Certifications { get; set; } = [];

    // Step 4: Education
    public string? EducationType { get; set; } // "GRADUATED", "STUDYING", "NO_DEGREE"
    public string? SchoolName { get; set; }
    public string? Degree { get; set; }
    public string? Specialization { get; set; }
    public int? YearOfStudy { get; set; }

    // Step 5: Description
    public string? Bio { get; set; }
    public int? ExperienceYears { get; set; }
    public string? TeachingMethodology { get; set; }
    public string? AchievementsAndResults { get; set; }

    public List<string> TeachingModes { get; set; } = [];

    // Location
    public string? ProvinceCode { get; set; }
    public string? DistrictCode { get; set; }

    // Step 6: Pricing
    public int? HourlyRateVnd { get; set; }
    public int? SessionRateVnd { get; set; }
    public int? MonthlyRateVnd { get; set; }
    public bool IsNegotiable { get; set; } = true;

    // Payout account for tuition transfers; not part of the reviewed public profile.
    public string? BankCode { get; set; }
    public string? BankAccountNumber { get; set; }
    public string? BankAccountName { get; set; }
    public TutorBankAccount? BankAccount => BankCode is null || BankAccountNumber is null || BankAccountName is null
        ? null : new(BankCode, BankAccountNumber, BankAccountName);

    // Ratings & Reviews Aggregate
    public decimal AverageRating { get; set; }
    public int ReviewCount { get; set; }

    public void UpdateRatingAggregate(IReadOnlyCollection<int> visibleRatings)
    {
        if (visibleRatings is null || visibleRatings.Count == 0)
        {
            ReviewCount = 0;
            AverageRating = 0.00m;
            return;
        }

        ReviewCount = visibleRatings.Count;
        var avg = (decimal)visibleRatings.Sum() / visibleRatings.Count;
        AverageRating = decimal.Round(avg, 2, MidpointRounding.AwayFromZero);
    }

    // Timestamps
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? SubmittedAt { get; set; }
    public DateTimeOffset? ApprovedAt { get; set; }
    public bool CanEdit(Guid? expectedVersion) => Status != TutorProfileStatus.PENDING_REVIEW &&
        (!expectedVersion.HasValue || expectedVersion == Version) &&
        (Status != TutorProfileStatus.APPROVED || expectedVersion.HasValue);

    public bool CanSubmit(Guid? expectedVersion) => Status is TutorProfileStatus.DRAFT or TutorProfileStatus.REJECTED &&
        (!expectedVersion.HasValue || expectedVersion == Version);

    public void ReconsiderApproval(bool complete, DateTimeOffset now)
    {
        if (Status != TutorProfileStatus.APPROVED) return;
        Status = complete ? TutorProfileStatus.PENDING_REVIEW : TutorProfileStatus.DRAFT;
        ApprovedAt = null;
        SubmittedAt = complete ? now : null;
    }

}
