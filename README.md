# وشقالوا — صوت العضو

An independent Arabic RTL prototype for understanding and improving association members' experiences. This folder was copied in full from `tabuk-hackathon`; all refactoring is confined to this copy. Original citizen-support routes and documents are retained under `legacy/` and are not served by Next.js.

## Run locally

```sh
npm ci
npm run setup
npm run dev
```

Open http://localhost:3011 for the member experience, or http://localhost:3011/admin for administration.

With `CXA_DEMO_MODE=true`, the prototype admin entry uses a login button without a password. Non-demo deployments require `CXA_ADMIN_PASSWORD`. On a fresh checkout, copy `.env.example` to `.env.local` and configure a session signing secret. Text AI uses `CXA_AI_PROVIDER=openai`, `CXA_OPENAI_API_KEY`, and `CXA_OPENAI_MODEL=gpt-4.1-mini`; Hamsa remains the voice provider. The copied Tabuk credentials were archived in ignored `legacy/.env.tabuk.local`; active CXA code does not read them.

From the containing workspace folder, `npm run setup` installs dependencies and configures the local demo; `npm run dev` starts this app. Both development and production use port **3011**. Setup preserves any existing `.env.local`.

## Membership journey from the PDF

- The member sidebar has **رحلة العضوية**: three questions, a membership comparison, and new/renewal application forms. The PDF's 100 / 500 / 5,000 SAR fees are explicitly synthetic, not official association prices.
- Forms validate name, email, membership number for renewals, and a PDF/PNG/JPEG document up to 2 MiB. File signatures are checked on the server. Documents and applications persist in the configured store.
- Tracking requires **both** the `MEM-…` reference and registered email. It returns the current status, written next step, and history without attachment bytes. The demo renewal number is `DEMO-2026`; activated demo applications also receive a usable renewal number.
- Admin **طلبات العضوية** reviews documents and advances received → reviewing → missing documents / approved / rejected. Missing documents can be resubmitted from tracking. Staff can simulate activation after approval, issuing a membership number valid for one year. No money is collected.
- Admin **الأسئلة والفجوات** groups actual assistant questions, source coverage, persistent helpfulness ratings, unknown questions, unclear answers, and form completion. These counters start empty and are separate from the 30 synthetic support observations.
- Unknown refund/certificate policies hand off unless a reviewed source covers them. Newly approved content affects future answers; logged answers are preserved.

These application forms are intentionally **demo-only** until official membership content and integration are supplied. Voice controls are enabled when Hamsa credentials are configured. See [local verification](docs/LOCAL_VERIFICATION.md).

## Preserved workflows

Written submissions with contact/location, voice, reference tracking, automatic linked tasks, task management, priority/deadline/repeat views, background refresh, archive/restore, and Arabic PDF exports are available alongside the association features. See [feature preservation checklist](docs/FEATURE_PARITY.md).

## What works

- Member conversation → approved-source answer and inline membership status; explicit follow-up → persisted request with attached discussion and tracking timeline. Questions alone create no support ticket.
- Live Hamsa voice calls with a prominent member entry, live transcript, pause/end controls, and explicit transcript-to-follow-up. Server-only credentials and a separate association demo agent. See [voice setup](docs/VOICE.md).
- Authenticated membership status: explicit mock in demo mode; optional external adapter for real members.
- Admin daily work queue, case side panel with assignment and member-visible notes, recurring issues, explicit-rating CSAT, journey indicators, filtered totals, and paginated records.
- Recommendations with supporting evidence, a proposed → approved → in progress → implemented → monitoring lifecycle, and fixed 14-day before/after windows.
- Reviewed knowledge sources, isolated demo/live content, report download (JSON), print report, and demo reset that preserves live records.
- Signed member identity, signed idempotent integration events, server-side admin authorization, signed HTTP-only session cookies, and ownership checks for tracking and ratings.

## Demo and AI boundaries

Thirty synthetic observations and fifteen explicit ratings are created on first use. These are test data, not association outcomes. The demo member account is shared between visitors; use fictional information only. Demo knowledge is approved **for this prototype only**, labelled as synthetic, and includes the PDF’s explicitly experimental membership categories and fees, with no official pricing or activation deadline claims. Add association-approved real sources in the knowledge editor before live use.

The assistant can prepare membership/renewal and support drafts directly in the conversation, prefill supplied details, read the member’s status and requests, and return a real tracking reference after confirmation. Each draft is editable, expires after 30 minutes, belongs to the signed member, and needs a separate review and explicit confirmation. Submission retries are idempotent. The assistant cannot approve applications, activate memberships, take payments, or submit through model tools.

With neither AI key configured, a labelled guided mode supports these workflows immediately. `CXA_AI_PROVIDER=auto` prefers OpenAI (`CXA_OPENAI_API_KEY`), then Gemini (`CXA_GEMINI_API_KEY`) if only its key is available; select `openai` or `gemini` explicitly to override. Either provider selects and runs the same allowlisted tools; a bounded tool loop supports natural conversation and approved-source retrieval. Provider failures fall back visibly to guided mode. Documents are uploaded only on the member’s confirmation and are not sent to the model. API keys stay on the server. Live AI calls have not been tested in this checkout because neither key is configured. Classification and administrative recommendations keep their existing optional AI integration. See [agent setup and verification](docs/AGENT.md).

Conversation history uses session storage within the current browser tab; requests and staff updates persist on the server. Answer-helpfulness choices are persisted for the separate clarity metric and do not contribute to CSAT. The member UI asks for service satisfaction after resolution.

CSAT = ratings of 4 or 5 / all explicit ratings × 100. Sentiment is a separate indicator. One observation can contribute to several topics but is counted once in the total. Impact compares topic share among submitted observations in equal 14-day windows; it is not a per-member rate or proof of causation. Incomplete windows are labelled.

## Storage and configuration

Local default: `.data/cxa.json`, written atomically and serialized within one Node process. PostgreSQL: set **`CXA_DATABASE_URL`**, which enables isolated `cxa_*` tables with JSONB entity payloads. The legacy `DATABASE_URL` is never used. No Tabuk table is altered. File storage is for a local single-process demo; choose PostgreSQL for hosted/serverless or multiple processes. The PostgreSQL adapter is implemented, but has not been verified against a live database in this workspace.

For HTTPS deployments set `CXA_SECURE_COOKIE=true`, `CXA_PUBLIC_ORIGIN`, an independent strong admin password, and a stable random `CXA_SESSION_SECRET`. Set `CXA_DEMO_MODE=false` to disable public demo login; real members then sign in through the signed Replit identity contract. Prototype request throttles are process-local; shared production limits belong at the deployment gateway.

## Verification

```sh
npm test
npm run test:api
npm run lint
npm run typecheck
npm run build
npm start
```

Tests use isolated temporary files, fake identities, and mocked provider failures. They do not touch live association systems or make paid AI requests. `npm run seed:demo` recreates only synthetic data; actual records remain intact. Do not seed while a file-backed server is running (the file store supports one process).

## Code map

| Location | Responsibility |
|---|---|
| `domain/types.ts` | Single canonical model for the new product |
| `domain/analysis.ts`, `knowledge.ts` | Rule fallback and approved-source answers |
| `domain/insights.ts`, `metrics.ts` | Evidence grouping, recommendations, CSAT, impact |
| `lib/cxa/` | Authentication and isolated persistent storage |
| `services/cxa/` | AI, membership integration, feedback insertion, client API |
| `app/api/cxa/[...path]/route.ts` | Validated member/admin/integration HTTP routes |
| `components/cxa/` | Member view, admin shell, six separate admin panels, shared UI |
| `legacy/` | Copied original routes, entry page, styling, scripts, documents |

See [UX redesign and verification](docs/UX_REDESIGN.md), [integration contract](docs/REPLIT_INTEGRATION.md), [demo walkthrough](docs/DEMO.md), [test evidence](docs/TEST_RESULTS.md), and [migration notes](MIGRATION.md).

Real Replit connectivity, official knowledge approval, genuine association data, and a verified PostgreSQL deployment require those external systems. Billing, organization benchmarking, and scheduled delivery of reports are future work. Live voice is active through the new authenticated CXA integration; the original Tabuk voice service remains available as a reference.

For a local demo that stays running after the starting terminal closes, run `npm run build` and then `npm run start:local`. This starts a detached local process; its PID and logs are in ignored `.data/server.pid` and `.data/server.log`. Running `start:local` again reuses a healthy existing app.


### Phone and hosted performance

The member chat renders while its demo session connects. New conversation cancels pending replies. Common greetings, membership choices and simple form shortcuts use the built-in approved prototype information without waiting for an AI provider; other text requests keep the configured OpenAI provider and fall back to guided help after a bounded wait. Note submissions use immediate rule-based classification.

Postgres loads collections in a batched query and writes only changed/deleted rows, retaining the existing transaction lock and data format. Production still requires persistent Postgres; local file storage is for a single local process.

Hamsa accepts the existing `CXA_HAMSA_API_KEY` and `CXA_HAMSA_AGENT_ID` settings. Legacy keys use the authenticated server room proxy; newer `sk_` keys use server-minted call tokens. `HAMSA_SECRET_KEY` / `HAMSA_API_KEY` and `HAMSA_AGENT_ID` also work. Keys remain server-only. A 401/403 from Hamsa indicates a provider credential or permission problem; changing frontend code cannot grant permissions to a rejected key.
