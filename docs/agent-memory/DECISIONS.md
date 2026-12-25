# TutorMatching Decision Memory

Search by ADR ID, subsystem, or keyword. Add only durable decisions; keep each ADR at 12 lines or fewer.

## ADR-001 - Repository-backed progressive memory

- Date: 2026-10-02
- Status: Accepted
- Context: Codex sessions need continuity without replaying full transcripts or loading all project documentation.
- Decision: Keep a short root `AGENTS.md` router, stable facts in `PROJECT.md`, one replaceable handoff in `SESSION.md`, and compact durable decisions in this file.
- Decision: Track all memory files in Git; update them only after material changes and never store secrets, personal data, raw logs, or transcripts.
- Consequence: New sessions search and load only relevant memory, while completed session history is intentionally discarded.
- Consequence: Contributors must repair stale memory when a code or product change invalidates it.

## ADR-002 - Spec Kit for feature delivery

- Date: 2026-10-02
- Status: Accepted
- Context: A single sprint document mixed requirements, design, tests, status, and AI guidance.
- Decision: Use the official Spec Kit constitution and one `specs/<feature-id>/` artifact set per feature.
- Decision: Keep reusable AI guidance in `docs/guides/AI-WORKFLOW.md`; sprint pages are short indexes.
- Consequence: Review gates follow specify, plan, tasks, analyze, implement, and converge artifacts.
- Consequence: Application behavior is not implemented until its feature tasks and gates are ready.

## ADR-003 - Unified frontend design system and semantic tokens

- Date: 2026-10-05
- Status: Accepted
- Context: Frontend UI lacked unified typography, role colors, and reusable component primitives.
- Decision: Enforce one font globally (Montserrat; since 2026-12-24 Poppins + Be Vietnam Pro for Vietnamese letters), Photonix-aligned button primitive in `components/button.tsx`, and semantic Tailwind v4 tokens in `globals.css`.
- Decision: Role color convention: Blue for Learner/Brand, Amber for Tutor, Crimson for Admin, Indigo for Shared/Messaging.
- Decision: Single source of design system truth is maintained under `frontend/docs/design-system/`.
- Consequence: All frontend pages and future components must use design system tokens and primitives without raw hex codes.

## ADR-004 - Dual JWT-refresh cookie authentication

- Date: 2026-10-09
- Status: Accepted
- Context: Browser clients require stateless access validation with server-side revocation and no credential leakage into JavaScript.
- Decision: Replace legacy Identity ticket cookies with short-lived (5m) HS256 JWT `accessToken` (path `/`) and single-use rotating `refreshToken` (path `/api/v1/auth`), both HttpOnly, Lax and Secure.
- Decision: Store SHA-256 refresh hashes and session family rows in PostgreSQL; detect reuse and revoke the family atomically.
- Decision: Preserve Identity lockout, CSRF, allowlisted CORS, 30m idle and 8h absolute session deadlines; tokens never appear in JSON.
- Consequence: Existing Identity authentication cookies are rejected; users must log in again. Frontend refresh handling is required upon access expiry.

## ADR-005 - Physical database identifiers use snake_case

- Date: 2026-10-11
- Status: Accepted
- Context: User requested consistent snake_case for the entire database, including Identity/history.
- Decision: Central EF model naming plus a customized provider history repository; no CLR/JSON/enum changes.
- Decision: Upgrade by renaming existing objects; preserve rows, relationships, security state and history.
- Decision: An explicit DatabaseMigrator normalizes old history before EF discovers migrations; startup never mutates schema.
- Consequence: Stop old API processes before upgrade; use forward fixes because original custom legacy names cannot be reconstructed reliably.
- Evidence: 87 backend tests pass; local catalog has zero uppercase identifiers with unchanged table OIDs/data row counts.

## ADR-006 - Canonical token timestamps and live role validation

- Date: 2026-10-11
- Status: Accepted
- Context: Approved removal of duplicated token state and stale session authorization.
- Decision: Persist nullable revoked_at/consumed_at only; preserve known legacy times and use -infinity for unknown historical events without reactivating credentials.
- Decision: Validate exactly one current Identity role matching the session on access and refresh; revoke mismatched sessions on refresh.
- Consequence: Npgsql infinity conversion stays enabled; unknown times must not be presented as real event dates. Stop old API before forward-only migration.
- Evidence: 92 backend tests pass, including inconsistent legacy state, timestamp transitions and role changes without stamp changes.

## ADR-007 - Unified root route and persistent learner layout shell

- Date: 2026-10-12
- Status: Accepted
- Context: Need unified `/` for guest landing and learner dashboard; eliminate layout remount/full reloads across learner routes.
- Decision: Reorganize routes under persistent `SiteShell`; guest sees `LandingView` on `/`, authenticated `LEARNER` sees `LearnerDashboardClient` on `/`.
- Decision: For `LEARNER`, keep persistent `LearnerShell` (`LearnerNavigationRail` + `DashboardTopBar`) across `/`, `/tutors`, `/messages`, `/settings`, and `/learner/*`.
- Decision: Internal navigation items in `navigation-rail.tsx` use Next.js `<Link>`. Legacy `/learner/dashboard` redirects to `/`. Tutors and Admins retain separate dashboard layouts.
- Consequence: Layout shells remain mounted without flicker or state wipe. No duplicate headers/footers.

## ADR-008 - Unified registration and progressive tutor onboarding

- Date: 2026-10-13
- Status: Accepted
- Context: Need unified identity registration with role-based routing and a multi-step onboarding flow for tutors.
- Decision: Use unified `POST /api/v1/auth/register` and `POST /api/v1/auth/login`. Response includes `role` and `tutorProfileStatus` (`DRAFT`, `PENDING_REVIEW`, `APPROVED`, `REJECTED`).
- Decision: Dedicated `TutorOnboarding` API (`/api/v1/tutor/onboarding/*`) supports draft autosave across 6 steps, avatar/cert uploads, and review submission.
- Consequence: Frontend routes `TUTOR` dynamically: `DRAFT` to `/tutor/onboarding`, `PENDING_REVIEW` to `/tutor/profile-edit`, and `APPROVED` to `/tutor/dashboard`.

## ADR-009 - Merge account roles directly into user_accounts

- Date: 2026-10-18
- Status: Accepted
- Context: DatabaseSchema designed single role directly in users table, but identity foundation split roles into asp_net_user_roles and asp_net_roles.
- Decision: Add `role` column to `user_accounts` table with canonical check constraint (`ADMIN`, `LEARNER`, `TUTOR`).
- Decision: Replace multi-table role storage with custom `ApplicationUserStore: IUserRoleStore<ApplicationUser>`, removing `asp_net_roles`, `asp_net_user_roles`, `asp_net_role_claims`.
- Consequence: Users have exactly one canonical role stored directly on `user_accounts`. Migration backfills existing roles from `asp_net_user_roles` before dropping legacy tables.


## ADR-010 - Version every tutor review decision

- Date: 2026-10-21
- Status: Accepted (Sprint 2 US3 / research R3, R11)
- Decision: Require the displayed expectedVersion on all admin decision routes, including Sprint 1 approve/reject aliases; no unversioned compatibility bypass.
- Decision: Keep full reasons in immutable action/version history, persist audit and Notification in the same transaction, and leave unknowable legacy reviewedVersion null.
- Consequence: Older clients must fetch admin review detail and send its current version; stale/resubmitted profiles return409.

## ADR-011 - Immutable hiring snapshots and conservative legacy migration

- Date: 2026-10-28
- Store original terms, effective proposals and accepted agreements as immutable JSONB value snapshots.
- Persist Guid concurrency versions, ordered history/proposals and durable learner-scoped create identities.
- Use one PostgreSQL transaction for business records and in-app notifications; no broker added.
- Serialize hiring against profile edits; lock accounts and catalogs before the request row.
- Preserve unknown legacy actors/listed prices as null; block upgrades with unverified accepted history.
- Block downgrade once new hiring data would lose meaning in the earlier schema.
- Evidence and rollout caveats: `specs/003-hire-negotiation/evidence.md` (Phase 2).


## ADR-012 - Durable learner create replay before offering validation

- Date: 2026-10-28
- Serialize create by learner/key advisory transaction lock before profile/account/catalog locks.
- Keep composite operation PK authoritative and roll back/reload unique-PK losers defensively.
- Replays require an active learner and matching canonical payload; return original immutable 201.
- Check current offering/date only on first execution so later state/price changes cannot break retry.
- Normalize optional text and schedule ordering before hashing; persist result with all business rows.
- UI freezes displayed offering during retry; explicit edits/offer refresh determine a new payload/key.
- Evidence: `specs/003-hire-negotiation/evidence.md` (Phase 3).


## ADR-013 - SignalR transport for Sprint4

- Date: 2026-11-01; explicitly approved by user.
- Server uses ASP.NET Core SignalR; frontend uses `@microsoft/signalr`, no Socket.IO.
- Supersedes initial Sprint4 periodic polling design; REST retains writes/history/reconciliation.
- Publish lightweight hints only after commit; no guaranteed delivery or database role for push.
- Custom hooks own connection/handlers/cache; reconnect/focus reconciles missed data through REST.
- Enforce live session revocation and recipient authorization; stop/clear on account switch.
- Message notification outbox remains durable; push failure never rolls back stored business data.
- Contract: `specs/004-messaging-admin-release/contracts/api.md` SignalR section.


## ADR-014 - VietQR sandbox package billing, completion payment gate, and hire reviews

- Date: 2026-11-08; explicitly approved by user.
- Package billing: `BillingSessions = Course?.SessionCount > 0 ? Course.SessionCount : SessionsPerWeek * 4`, `AmountVnd = AgreedPriceVnd * BillingSessions`.
- Completion gate: `HireRequest.Complete()` requires `PaymentStatusCode == "PAID"` (or `IsLegacy == true`), throwing `HireRuleException("payment_required")` (`409 Conflict`).
- Naming isolation: tuition payments use `hire_payments` (`HirePayment`) and post-lesson learner reviews use `hire_reviews` (`HireReview`), keeping `tutor_profile_reviews` dedicated to admin onboarding reviews.
- Rating aggregates (`average_rating`, `review_count`) are updated transactionally on `tutor_profiles` inside `HireRequestStore`.
- Evidence: `specs/009-hire-payment-and-reviews/evidence.md`.

## ADR-015 - Tutor workspace uses the brand palette

- Date: 2026-11-11; requested by user.
- Tutor UI shares the Learner `brand-*` palette; the amber `tutor-*` / `role-tutor` tokens were removed from `frontend/src/app/globals.css`.
- UI primitives no longer expose a `"tutor"` variant (Button, IconButton, Badge, Tabs, WelcomeBanner, Spinner, Checkbox, Radio, Switch, Slider, FAB); use `"brand"`.
- Amber stays reserved for warning/pending status (`status-warning`), not role identity.

## ADR-016 - Hire payment method: bank transfer or cash

- Date: 2026-12-05; requested by user.
- `hire_requests.payment_method_code` = `BANK_TRANSFER` (default) | `CASH`, chosen by the learner when creating the request (`paymentMethod`, optional in API).
- Bank transfer keeps the ADR-014 VietQR flow (learner initiates + confirms); `pay` action only for `BANK_TRANSFER`.
- Cash: no QR. The tutor, who receives the money, calls `POST /hire-requests/{id}/payments/cash-confirmation` (`confirmCash` action) after ACCEPTED; this records a `CASH` `hire_payments` row already `PAID`. Learners cannot self-confirm cash.
- `HireWriteSession.AddPayment` now requires payer == request learner (not actor), so a tutor can record the learner's cash payment.
- Evidence: `HirePaymentEndpointTests.CashPayment_IsConfirmedByTutorOnly_AndUnlocksCompletion`.

## ADR-017 - Two-sided confirmation for transfers, lessons and refunds

- Date: 2026-12-22; requested by user. Supersedes the learner self-confirmation in ADR-014/ADR-016.
- Transfer: learner reports (`AWAITING_CONFIRMATION`), tutor confirms receipt (`PAID`) or not (`PENDING`). The QR needs the tutor's bank account.
- Lessons: `hire_sessions` are generated from the agreed schedule. Tutor marks after the lesson ends (Vietnam time, `PAID` only); learner confirms or disputes; 3 days of silence counts as confirmed.
- `complete` needs `PAID` and every lesson settled. Legacy requests and `PAID` requests without sessions keep the old rule.
- Cancelling after payment records `refund_amount_vnd` = untaught lessons x unit price (`REFUND_PENDING` -> `REFUNDED` by the learner). The system never moves money.
- Demand posts are stored only for signed-in learners; matched tutors apply once per post (`demand_applications`).
- Evidence: `HireSessionTests`, `HireSessionEndpointTests`, `TutorMatchingProfileApiTests`, `hire-payment-and-review.spec.ts`.

## ADR-018 - Tutor-created lessons, billed per lesson or per course

- Date: 2026-12-24; requested by user. Supersedes the generated lessons, billing, completion and refund rules in ADR-017.
- Accepting or paying creates no lessons. The tutor creates each one, the learner confirms it at any time (`ATTENDED`), then the tutor completes it (`CONFIRMED`). Order set by the user; no confirmation by silence.
- No course = `BillsPerLesson`: open-ended, taught first. The tutor bills every completed unpaid lesson, after each one or accumulated (`issueBill`, or `confirmCash`). Teaching goes on while a bill is open; billing again replaces it with the total.
- With a course: the whole course is paid up front and caps the lessons (split chosen by the agent, not the user).
- Completing needs no debt, at least one lesson and none open. Cancelling keeps attended lessons payable. Paid but untaught lessons are owed back.
- Migration `LearnerConfirmsLessonFirst` converts the old tutor-first rows. `RemoveGeneratedLessons` deletes generated lessons nobody taught. Old prepaid packages without a course become credit.
- Evidence: `HireSessionTests`, `HireSessionEndpointTests`, `HirePaymentEndpointTests`, `PaymentCheckoutDialog.test.tsx`.

## ADR-019 - CV autofill suggests, the tutor decides

- Date: 2026-12-25; feature requested by user, details chosen by the agent.
- Gemini `gemini-3.5-flash-lite` reads the CV with `store: false`. The API keeps no file and logs no content; each read needs consent and uses one of 5 daily tries, even when Gemini fails.
- Model output is untrusted: `ExtractTutorCvHandler` empties impossible values and matches subjects and levels to the active catalog.
- Nothing is saved until the tutor saves the draft. Only empty or default fields are preselected; lists gain entries, other fields are replaced. Picked name, birth date and phone change the account.
- Only `DRAFT` and `REJECTED` profiles can use it.
- Real CVs need a paid Gemini key and a check of Law 91/2025/QH15 first (tasks T021-T023).
- Evidence: `CvExtractEndpointTests`, `GeminiCvExtractorTests`, `cv-autofill.test.tsx`, `specs/012-cv-autofill/research.md` R9.
