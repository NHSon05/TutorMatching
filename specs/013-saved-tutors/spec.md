# Feature Specification: Saved Tutors

## User Scenarios & Testing

### User Story 1 - Revisit a saved tutor (Priority: P1)

A learner can save a tutor from a search or match card, then open “Đã lưu” from
learner navigation to revisit the profile.

**Independent test**: Save a tutor, open “Đã lưu”, reload, then remove the save.

1. Given an available tutor, when a learner selects the heart, then the tutor
   appears in that learner's saved list.
2. Given a saved tutor, when the learner removes the save, then the tutor
   disappears from the list and the heart clears on other views.
3. Given an empty list or a failed load, then the page shows the corresponding
   state and offers discovery or retry respectively.

## Requirements

- **FR-001**: Learners can save and remove tutors from an account-specific list.
- **FR-002**: Learner navigation links to “Đã lưu” and saved entries link to
  currently public tutor profiles. A signed-out visitor is prompted to sign in.
- **FR-003**: Saved data persists between visits. Unavailable tutor profiles are hidden.

**Traceability**: Extends the existing learner bookmark flow and tutor profile
discovery (SRS FR-07/FR-08, UC-07/UC-08, BR-01 and AC-03 as traced in
[spec 002](../002-tutor-discovery/spec.md)). This UI uses the existing
learner-only bookmark authorization and public profile visibility rules.

## Success Criteria

- **SC-001**: One save makes one entry visible via “Đã lưu” after reload.
- **SC-002**: Removing the last save returns the learner to the empty state.
