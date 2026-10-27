# Feature preservation checklist

The original `/home/khaled/projects/mar/tabuk-hackathon` is the baseline. The copied project adds association capabilities and preserves the original operating workflows. Domain labels map to association services and teams; original municipal records are not relabelled as member data.

| Original capability | Working copy |
|---|---|
| Written submission with name, phone, district and neighborhood | Dedicated **ملاحظة جديدة** form; contact and optional city/location retained with the request |
| Voice interaction and transcript | Hamsa voice entry and microphone, separate association agent, pause/end and transcript-to-follow-up |
| Reference-number tracking and status timeline | Own requests plus reference lookup, copy reference, history and status timeline |
| Automatic analysis, categorization, routing and urgency | Existing AI credentials restored to server-only CXA configuration; topic/service analysis, editable routing, urgency and operational score |
| Automatic task per submission | Atomic task creation with explicit feedback; old records gain linked tasks once |
| Task management | Create, assign, edit description, priority, deadline, status, complete/cancel and archive/restore |
| Urgent, repeated, service/category and city views | Inbox filters, operational indicators, analytics by team/service, status, recorded city and sentiment |
| Repeated-problem insights and root-cause proposals | Evidence-linked repeated-topic groups, hypotheses and improvement recommendations |
| Status changes and mark resolved | Case details support routing, progress notes, next status and a direct resolve action; linked task status synchronizes |
| Internal due/SLA visibility | Editable **internal follow-up date**, overdue filters and priority weighting; no invented official association SLA |
| Individual PDF | Arabic PDF from inbox, case details and member tracking, including attached conversation and history |
| Overall PDF | Arabic multi-page report across all filtered records, metrics, improvements and tasks, independent of inbox pagination |
| Delete record/task | Recoverable archive with explicit restore, keeping evidence and history intact |
| Background refresh | Admin refreshes every 10 seconds while visible; pauses during focused editing or open case dialogs; user can toggle it |
| Association additions | Member assistant, approved sources, membership status, journey, CSAT, voice-of-member dashboard, recommendations and impact tracking remain |

## Data preservation

All 67 baseline source files match the pre-refactor SHA-256 manifest. No original source or database record was modified. Existing local CXA data gains a `tasks` collection; missing tasks are backfilled on first read and saved without modifying observations. PostgreSQL adds only `cxa_tasks` and a migration marker in `cxa_meta`; existing entity tables stay intact. The optional PostgreSQL path has not been validated against a live database here.

Tasks and requests have separate statuses: completing a task does not silently resolve the member's request. Explicit request resolution completes its linked task. Internal follow-up dates are team targets, not official association service promises. Repeat signals group shared topics/service/location within each dataset and do not assert that submissions are exact duplicates.

Historical original routes/components/services remain in the full copied folder for reference. The active implementation preserves their operating capabilities using authenticated CXA endpoints and isolated member data.
