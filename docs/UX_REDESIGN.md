# UX redesign — 20 October 2026

Implemented in the copied `weshqalu-cxa` project.

## Member experience

- Demo visitors enter the help workspace directly. Production members still require the signed association identity.
- Two navigation destinations: help and own requests.
- Three initial tasks: membership status, membership information, and an explicit problem/suggestion.
- Questions use `POST /assistant`; they do not create support records, recommendations, or service ratings.
- Conversation messages and local answer-helpfulness choices survive reloads within the same browser tab using session storage. This is prototype conversation history, not a server-side threaded messaging system. Short contextual follow-ups retrieve approved knowledge using recent questions; the assistant is not a general conversational agent.
- Activation questions display the authenticated membership adapter result inline when available; a manual status action remains available after an adapter failure.
- Explicit feedback or follow-up creates a request. Escalation retains the original question as its subject and attaches the discussion separately.
- Member tracking uses authenticated own requests, a three-stage timeline, member-visible staff notes, and manual refresh.
- Service CSAT is requested in the UI only after a resolved/closed request. Answer helpfulness is a separate local interaction and never enters CSAT.

## Administration

- Overview leads with unresolved cases, elevated priorities, and improvements awaiting review.
- Queue respects the active report filters across the full dataset; high priority first, then oldest first.
- Case details use a modal side panel with keyboard dismissal, focus containment, assignment, and member-visible updates.
- The same case status can receive additional notes. Assigned owner and notes persist in the existing store.
- Repeated issues link to filtered evidence. Recommendation owners can be edited; approval and impact-window safeguards remain.
- Global filters are available in a compact disclosure. Detailed reporting and journey indicators remain accessible.

## Visual system

IBM Plex Sans Arabic for readable interface text; Reem Kufi reserved for the wordmark. White and slate surfaces, deep teal actions, a request-progress timeline, larger controls, visible focus, and reduced-motion support. Responsive layouts cover member tasks, conversation, tracking, administrative navigation, and modal case details.

## Verification and limits

62 automated tests pass, including question-without-ticket behavior, contextual follow-up, assistant authorization, inferred service, attached discussion, persistent assignment/notes, and queue filtering. Lint, TypeScript, and production build pass. Browser checks cover desktop/mobile layouts and the member/admin lifecycle; screenshots are in `docs/screenshots`.

These are implementation checks. Five representative-user usability sessions have not been conducted. All demonstrated data and membership states remain synthetic. Official membership categories, fees, deadlines, live Replit connectivity, and live PostgreSQL are not asserted.
