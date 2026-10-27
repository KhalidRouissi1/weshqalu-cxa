# Verification — 20 October 2026

All results below are local prototype verification. No actual association records, live Replit system, live PostgreSQL database, or paid AI request was used.

| Check | Result | Scope |
|---|---|---|
| `npm test` | **57 passed, 0 failed** | 38 domain tests and 19 route-handler tests |
| Synthetic classification scenarios | **30/30 exact topic sets passed** | Deterministic fallback on Arabic, Saudi-style wording, English, and mixed-topic examples; not a model-accuracy estimate |
| Source-grounded answers | Passed | Main scenario, missing knowledge, source approval, demo/live separation, injection-like message |
| CSAT and aggregation | Passed | Explicit ratings only, no-rating null state, full filtered dataset, linked ratings, multi-topic totals |
| Improvement measurement | Passed | Equal 14-day windows, non-overlap, denominator counts, incomplete-window handling |
| Authorization | Passed | Unauthenticated/admin/member separation, ownership of tracking and ratings, tampered cookies, cross-origin mutation rejection |
| Integration contract | Passed locally | Signed fake identity, mock membership status, unavailable live status, webhook signature, concurrent duplicate delivery idempotency |
| Provider behavior | Passed with mocks | Failure fallback, valid structured result, invalid enum rejection, recommendation evidence and persistent AI provenance |
| Data preservation | Passed | Reset recreates synthetic observations while preserving live-labelled test records and integration events |
| `npm run lint` | Passed | Active implementation, no warnings; original reference code excluded |
| `npm run typecheck` | Passed | Full TypeScript project |
| `npm run build` | Passed | Next.js 15.5.9 optimized production build |
| Production HTTP smoke | Passed | Root/admin pages 200, anonymous dashboard 401, retired `/api/calls` 404, authenticated dashboard and report 200 |
| Original folder integrity | **67 source/config files unchanged** | SHA-256 comparison before/after; excludes `.git`, `node_modules`, generated `.next` |

Raw automated output: [test-output.txt](test-output.txt). HTTP results: [http-smoke-results.json](http-smoke-results.json).

## Browser verification

Verified in the in-app browser, then reloaded against the production server on port 3011:

- Demo member login; submit the main membership/types/activation scenario.
- Two-topic classification, approved demo citations, and explicit handoff rather than an invented activation date.
- Open the cited source, save a 5/5 rating, and find the persisted reference and timeline in the member's requests.
- Read the explicitly labelled mock membership status.
- Sign out and sign into administration; render all dashboard sections and recommendation cards without browser console errors.
- Filter to events: six observations; switch to live data: zero observations and “—” satisfaction rather than fabricated results; clear filters to restore all records.
- Inspect narrow/mobile and wide/desktop layouts. Read-only DOM measurements showed no document-level horizontal overflow; dense tables and journey charts have their own scroll containers. Restore default viewport after testing.

The browser walkthrough created one additional synthetic observation and one explicit rating. The prepared sample contains 30 observations/15 ratings; the currently running demo contains 31 observations/16 ratings because the verified walkthrough was retained.

![Admin dashboard preview](screenshots/admin-dashboard.jpg)

## Not externally verified

- Actual association knowledge, membership rules, approval, and business outcomes.
- Actual Replit authentication/API behavior or hackathon PDF requirements (not supplied).
- Live AI output quality. AI success/failure behavior was tested with mocked responses; a real key is optional configuration.
- A live PostgreSQL connection or multi-instance deployment. The adapter and isolated migration are supplied; all executed tests used isolated local files.
- Microphone/provider voice behavior. The copied voice implementation is retained as reference; the new active journey is text-first.

## UX redesign verification — 2026-10-20

- 62 automated tests pass; see `ux-test-output.txt`.
- Lint, TypeScript, and production build pass.
- Added coverage for assistant responses without support/survey writes, contextual follow-up, assistant authorization and validation, service inference, attached discussion, assignment and same-status member-visible notes, and filtered unresolved queues.
- Browser walkthrough verified one-action membership status, main question with inline status, explicit escalation, request tracking, admin case assignment, and member visibility of the staff update.
- Mobile member and administrative layouts fit without page-level horizontal overflow at the tested narrow viewport. Console inspection reported no errors or warnings.
- These are implementation checks, not representative-user usability sessions. Live association systems remain unverified.

## Voice restoration verification — 2026-10-20

- 69 tests pass; `voice-test-output.txt` records the run. Lint, TypeScript, and production build pass.
- A real Hamsa smoke check returned 200 for token creation, conversation initialization, and cleanup (`voice-provider-check.json`). Only synthetic context was sent; no microphone was connected.
- Browser checks confirmed the prominent voice entry, enabled call-start control, microphone shortcut, no console errors, and no page-level overflow at the tested mobile width.
- Spoken audio quality and a live member conversation remain for user microphone testing.

## Restored workflow verification — 2026-10-20

- 79 tests pass (`parity-test-output.txt`); final production build includes successful lint and TypeScript checks.
- Browser submitted synthetic contact/location details, created a linked task, edited its owner, urgency, deadline and progress, and resolved the member request. The linked task became completed with its other fields retained.
- Analytics displayed the new recorded city and distributions; the final production page showed no connection-error notice.
- Task and analytics layouts fit a 390px viewport without document-level horizontal overflow. Temporary viewport overrides were reset.
- The production PDF download succeeded: 14 A4 pages covering all 34 current synthetic records. First and last pages, plus an individual export, were rendered and visually checked for Arabic shaping, direction and clipping.
- Source parity remains 67 unchanged original source/config files. Feature mapping and limits are in `FEATURE_PARITY.md`.
- Voice is available in the member journey. Provider transport was tested previously; microphone audio, live PostgreSQL and Replit integration remain unverified.

![Restored task workflow](screenshots/restored-tasks.jpg)
