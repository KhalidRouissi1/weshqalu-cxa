# Active CXA endpoints
  
All endpoints are under `/api/cxa`. Cookies are signed and HTTP-only; reads are uncached. Mutations verify browser origin. All admin resources enforce authorization server-side.

| Method | Path | Access |
|---|---|---|
| GET / POST / DELETE | `/session` | Inspect/login/logout; member demo or signed identity; admin password |
| POST | `/assistant` | Member; source answer and contextual follow-up without creating a ticket |
| GET | `/voice/config` | Member; voice availability without credentials |
| POST / DELETE | `/voice/*` | Member; tightly scoped Hamsa SDK proxy and call cleanup; see `docs/VOICE.md` |
| GET / POST | `/feedback` | Member sees own records; admin sees filtered records; member creates |
| GET | `/track/:reference` | Owning member or admin |
| POST | `/surveys` | Owning member; one updatable rating per observation |
| GET | `/membership` | Member's own status; mock or configured adapter |
| GET | `/knowledge/:id` | Approved same-dataset source for member; any source for admin |
| GET | `/dashboard` | Admin |
| GET | `/report` | Admin; downloadable JSON |
| GET | `/problems/:id/evidence` | Admin; filtered supporting observations |
| PATCH | `/feedback/:id` | Admin; validated lifecycle transition, optional owner and member-visible note |
| PATCH | `/recommendations/:id` | Admin; sequential transition and optional owner |
| POST | `/recommendations/generate` | Admin; AI draft from evidence, only while proposed |
| POST | `/knowledge` | Admin; create/update and approve/revoke a source |
| POST | `/demo/reset` | Admin; synthetic records only |
| POST | `/integration/events` | Signed integration; idempotent external event ID |

Filters: `from`, `to` (UTC dates, inclusive), `service`, `stage`, `topic`, `status`, `search`, `dataset=all|demo|live`. Inbox also accepts positive integer `page`; page size is 10. Aggregates are computed over all matching records before pagination.

Errors return `{ "error": "Arabic user-facing message" }` with 400/401/403/404/409/413/429/502/503 as appropriate. New observations return 201. Raw provider or database errors are never exposed to clients. See `docs/REPLIT_INTEGRATION.md` for signing and identity payloads.

`POST /assistant`: `{ text, context? }` (2–2000 character message; optional recent-question context up to 5000). Returns `{ answer, analysis }` without writes to support or survey records.

`POST /feedback`: `{ text, service?, context? }`. Service is inferred when omitted; optional attached discussion up to 8000 characters is stored separately from the request subject.

`GET /dashboard` also returns `queue`: all unresolved matching cases, ordered by high priority then oldest creation date. `PATCH /feedback/:id` accepts `{ status, owner?, note? }`; notes/assignment can append history without changing status.

## Restored workflows

- `GET /tasks`: admin work tasks under active filters; optional `taskStatus` and `taskArchive=archived`.
- `POST /tasks`: admin creates a standalone or linked task (`title`, `service`, `demo`, optional `feedbackId`, `description`, `owner`, `priority`, `dueAt`).
- `PATCH /tasks/:id`: edit task details, status, owner, priority, deadline or archive state.
- `DELETE /tasks/:id`: archive a task; restore with `{ archived: false }`.
- `DELETE /feedback/:id`: archive a request; restore with a validated `status` and `{ archived: false }`.
- `GET /feedback/:id/pdf`: owning member or admin; individual Arabic PDF with history.
- `GET /report/pdf`: admin; all filtered records with metrics, recommendations and tasks.
- `POST /feedback` accepts optional `details: { fullName, phone, city, district, neighborhood }`; explicit observations create a task in the same transaction.
- `PATCH /feedback/:id` additionally accepts `urgency`, `service`, nullable `dueAt`, and `archived`. Case changes synchronize the linked task.
- Operational filters: `priority=dangerous|high|normal|low`, `city`, `repeated=true`, `overdue=true`, and `archive=active|archived|all` (default active).

Deadlines are optional internal follow-up targets. Repeat indicators are grouped by topic/service/location and dataset. Task completion does not automatically resolve a request; explicit request resolution completes its task.
