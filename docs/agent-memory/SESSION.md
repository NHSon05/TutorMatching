# Current Session Handoff

- **Latest work**: CV autofill for tutor onboarding (ADR-019, spec 012) on 2026-12-25, branch `feat/cv-ocr-autofill`, not merged to `main`.
- **Evidence**: `specs/012-cv-autofill/tasks.md` T005-T020. Open: T004 (is it in the SRS?) before merging; T021-T023 belong to the project owner.
- **Before that**: tutor-created lessons with per-lesson or per-course billing (ADR-018, spec 011).
- **Report**: the Word report still describes auto-generated lessons and prepaid packages.
- **Demo data**: Development startup seeds one paid class; accounts are in `README.md`. The dev database already has the migration.
- **Report file**: updated copy is `docs/report/BaoCao_PBL3_He-Thong-Tim-Kiem-Gia-Su.docx` (the only report copy kept). Current diagrams are the `.svg`/`.png` files; three `.puml` files are marked as old.
- **Next steps**: start the updated API; in Word, refresh the table of contents and check page breaks.
- **E2E note**: the API allows 120 requests/minute per IP, so run Playwright journeys about a minute apart. The browser fixture in `backend/tests/performance/tutor-discovery` does not register the payment/lesson handlers.

## Still open from 010-google-oauth

- T036 button in `RegisterCard`; T040 429 + log-capture checks; T042 `google-auth.spec.ts`; T043 PROJECT-MAP; T044–T046 quickstart evidence and converge.

## Known gaps

- Password reset, admin audit viewer, articles, retention job; `next` 16.3.6 has published advisories.
