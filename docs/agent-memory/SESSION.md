# Current Session Handoff

- **Latest work**: `011-paid-lessons-and-applications`, implemented and verified on 2026-12-22, branch `feat/report`, nothing committed. The same working tree also holds an earlier dead-code cleanup.
- **Evidence**: Domain 145, Application 117, API integration 349, Vitest 364, tsc/eslint/`next build` clean, two Playwright journeys on a throwaway database.
- **Demo data**: Development startup seeds one paid class; accounts are in `README.md`. The dev database already has the migration.
- **Report**: updated copy is `docs/report/BaoCao_PBL3_Edora_TutorMatching_capnhat.docx`; the original is untouched. Current diagrams are the `.svg`/`.png` files; three `.puml` files are marked as old.
- **Next steps**: start the updated API; in Word, refresh the table of contents and check page breaks.
- **E2E note**: the API allows 120 requests/minute per IP, so run Playwright journeys about a minute apart. The browser fixture in `backend/tests/performance/tutor-discovery` does not register the payment/lesson handlers.

## Still open from 010-google-oauth

- T036 button in `RegisterCard`; T040 429 + log-capture checks; T042 `google-auth.spec.ts`; T043 PROJECT-MAP; T044–T046 quickstart evidence and converge.

## Known gaps

- Password reset, admin audit viewer, articles, retention job; `next` 16.3.6 has published advisories.
