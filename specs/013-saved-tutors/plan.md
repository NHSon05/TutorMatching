# Implementation Plan: Saved Tutors

## Technical Context

Next.js App Router, React Query, the learner shell, and the existing
learner-only bookmark API. No schema or API contract changes.

## Constitution Check

Public detail data follows the existing discovery rules and bookmark ownership
remains enforced by the API. The protected page uses the learner auth guard.
The acceptance test covers card-to-list navigation and removal.

## Implementation

- Add learner navigation and the protected `/learner/saved-tutors` page.
- Share the bookmark query by account across cards, profiles and the page.
- Resolve public tutor profiles for the current page only and reuse tutor cards.
- Verify the save/remove integration and existing profile and discovery tests.

## Design References

[Existing bookmark contract](../../backend/src/TutorMatching.Api/Controllers/SavedTutorsController.cs)
and [bookmark record](../../backend/src/TutorMatching.Domain/Tutors/SavedTutor.cs).
To verify manually, save a tutor from discovery, open “Đã lưu”, reload, open
the tutor profile, then remove the tutor and check that the list updates.
