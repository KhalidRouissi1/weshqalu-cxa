# Local verification — 2026-11-25

The attached membership-journey brief is implemented as a local demo, alongside the existing support application.

## Checks

- 87 individual checks passed: 35 existing API checks, 38 domain checks, 4 operational checks, 2 voice transcript checks, and 8 new membership journey checks.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed (Next.js 15.5.28).
- Browser: selected individual/student/learning and received the student recommendation; compared the three synthetic fee options; submitted a synthetic student application with a real PDF document; received a `MEM-…` reference and next step; signed into administration, found that same application, and saved a staff review status and note.
- Production browser check: the student-fee answer cited the demo source; a helpful rating was saved; a refund question handed off without a fabricated source. The improvement panel showed 2 questions, 50% source coverage, 1 helpful rating, and the refund content gap.
- New API checks verify wrong-email rejection, attachment access, document validation, staff-only state transitions, missing-document replacement, one-year activation, renewal validation, form idempotency, question grouping, persisted/revised helpfulness ratings, policy gaps, and future answers after source approval.

The tests use separate temporary storage and no paid services. The single browser-created application is explicitly synthetic and retained so the local demo has a reviewable example.

## Running

From the containing workspace, `npm run dev` configures the local demo if necessary and starts port 3011. `npm run setup` also installs dependencies. Inside the app, use `npm run build` followed by `npm start` for production mode. Stop any running development server before a production build, because both use `.next/`.

Member app: http://localhost:3011. Administration: http://localhost:3011/admin. Local demo password: `cxa-demo-2026`.

## Remaining external setup

Official membership knowledge, live payments, association-system integration, and Hamsa voice credentials are not supplied. Application submission and activation are explicitly simulated. Voice entry is enabled only when its provider is configured. PostgreSQL support is implemented, but no live PostgreSQL deployment was tested. Local storage persists in ignored `.data/cxa.json` and is intended for a single running process.

## Request connection and pagination repair

The local server had stopped, causing failed assistant calls, lookup failures, and paging requests that left stale results visible. Local startup now supports `npm run start:local`, using a detached process with logs and PID in `.data/`. It was verified healthy after the startup command exited; repeating the command reused the existing app.

Pagination now commits its page number only when loading succeeds, retains the previous list during loading/failure, and offers a retry. Request-list errors are separate from conversation errors. Reference lookup has a bounded pending state and a fixed-width button. The API client bounds request time, preserves caller cancellation, rejects malformed responses, and does not automatically replay writes.

Browser checks passed for pages 1, 2, and 3 (10 distinct records each; 30 total), backward navigation, the correct `CXA-DEMO-022` card, unchanged lookup button dimensions before/after lookup, and assistant answers to English and Arabic questions. Five API-client regressions and one request-pagination/lookup regression were added. All six test files passed (93 individual checks across the files); the production build, lint, and type checks passed.
