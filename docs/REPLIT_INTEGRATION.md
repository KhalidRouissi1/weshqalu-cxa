# Proposed Replit contract (implemented locally, not verified with the association)

The original Replit project and hackathon PDF were not available. This document is an adapter contract to validate with their owners, not a claim that their existing API has these endpoints. No membership update, payment, or renewal is performed by this integration.

## 1. Establish a member session

The trusted Replit backend signs an assertion with `CXA_MEMBER_AUTH_SECRET`. Never expose this secret to browser code.

```ts
import { createHmac } from 'node:crypto';
const payload = Buffer.from(JSON.stringify({
  memberId: 'your-stable-member-id',
  name: 'Verified member name',
  expiresAt: Date.now() + 120_000, // milliseconds, at most five minutes ahead
})).toString('base64url');
const assertion = `${payload}.${createHmac('sha256', sharedSecret)
  .update(payload).digest('base64url')}`;
```

The browser submits `{ "role": "member", "assertion": "..." }` to `POST /api/cxa/session` on the CXA origin. Use a same-origin relay or a dedicated frontend callback to hand the short-lived assertion to the browser; never place secrets or long-lived tokens in query parameters. The server verifies the signature/expiry and upserts a live member. The signed CXA cookie then authorizes only that member's own records. The reserved `member-demo` ID is rejected for live identity. Demo sessions are disabled with `CXA_DEMO_MODE=false`.

## 2. Receive observations, once per external event

Configure `CXA_WEBHOOK_SECRET`. Send `POST /api/cxa/integration/events`:

```json
{
  "eventId": "a-stable-unique-event-id",
  "memberId": "your-stable-member-id",
  "service": "membership",
  "text": "لا أعرف كيف أتابع حالة طلب العضوية"
}
```

Valid services: `membership`, `events`, `services`, `support`. The member must already be registered via signed identity. Payload limit: 32 KB, text 5–8000 characters.

Headers:

- `x-cxa-timestamp`: Unix time in **milliseconds**, within five minutes.
- `x-cxa-signature`: hex HMAC-SHA256 of `${timestamp}.${exactRawRequestBody}` using the webhook secret.

A successful response includes `feedbackId`, `reference` (first creation), and `duplicate`. Retries with the same `eventId`, including concurrent deliveries, return the existing `feedbackId`. Signature verification precedes parsing and processing. Observation, evidence grouping, recommendations, and event registration are persisted together. Processing is awaited before acknowledging a new event; timeouts can be retried safely.

## 3. Read the authenticated member's current status

Set `CXA_MEMBERSHIP_API_URL` to the trusted backend base URL (HTTPS) and `CXA_MEMBERSHIP_API_TOKEN` to a backend-only bearer token. The CXA adapter calls:

```http
GET {base}/members/{urlEncodedVerifiedMemberId}/status
Authorization: Bearer <token>
```

Expected response:

```json
{
  "memberId": "your-stable-member-id",
  "status": "pending",
  "updatedAt": "2026-10-20T10:00:00.000Z"
}
```

Status enum: `pending|active|expired`. The adapter validates matching member ID and timestamp. It does not derive status from AI or trust a member ID supplied by the browser. Without this configuration, live members see “status unavailable”; demo members see only the mock.

## 4. Follow status updates

An authenticated member can poll `GET /api/cxa/track/:reference`; the admin can move feedback through `PATCH /api/cxa/feedback/:id`. The JSON report is admin-only. This prototype does not yet push outbound events or use the association's existing SSO.

## Storage and deployment

Use `CXA_DATABASE_URL` for a hosted/serverless deployment. Local file storage supports one process only. PostgreSQL uses a transaction and advisory lock for concurrent event idempotency. All `cxa_*` tables are independent of legacy Tabuk tables. See `migrations/001_cxa.sql` for schema and `lib/cxa/store.ts` for the adapter.

Integration tests use isolated temporary storage and fake signed identities/events. No actual Replit system was accessed. Acceptance against the real system must verify identity binding, approved knowledge, signature handling, timeouts, duplicate retries, ownership, persistence, and member-status schema.
