# Conversational member actions

The advisor’s suggestion is implemented as a task flow inside the conversation: explain → offer help → prepare an editable draft → collect the missing details/document → review → member confirmation → create the record → show its real reference and tracking view.

Supported actions:

- Prepare new student, professional, or organizational membership applications.
- Prepare renewals with the existing membership-number validation.
- Prepare support follow-ups and carry the discussion into an editable draft.
- Read the member’s current membership status, recent support requests and owned applications.
- Track a CXA request by its reference, or an MEM application by reference and registered email.

Application submission remains demo-only, as with the original form. Staff still review documents and decide approval/activation. No payment is collected and no request is submitted to an external association system.

## Enable AI planning

Set `CXA_OPENAI_API_KEY` in the app’s server `.env.local` (or deployment secrets). The existing `CXA_OPENAI_MODEL` defaults to `gpt-4.1-mini`; use a Responses-compatible model with function calling. Restart the app after changing configuration. Never put a key in a `NEXT_PUBLIC_` variable or browser UI.

No key is configured in the prepared workspace. The app currently labels itself as a guided assistant. Its workflows operate without an AI provider. With a key, the server calls the OpenAI Responses API using strict function schemas, `store: false`, at most three model rounds and six successful tool calls, and a 16-second provider budget. There are no submission, payment, admin, arbitrary HTTP, file-reading, shell, or activation tools. A provider failure is shown and the guided flow remains usable.

Implementation follows [OpenAI’s function-calling guide](https://developers.openai.com/api/docs/guides/function-calling). Tests mock provider responses; no paid request or real-provider verification was performed.

## Confirmation and persistence

Drafts live in `agentActions` / `cxa_agent_actions`. Existing file stores migrate without removing their data. Each draft records the signed member, demo/live dataset, revision, expiry, review status, confirmation time and resulting record ID. The model can prepare drafts but cannot call the confirmation endpoint. The member’s review button validates and persists a new revision; confirmation uses that server-side payload, requires explicit consent and the matching revision, and validates any attachment. Duplicate or concurrent confirmations return the same record. Cancelled and expired drafts cannot submit.

Uploaded documents remain in the existing application store, with the same size/type/signature rules and staff-only download route. Documents are not transmitted to the AI model. Inputs, tool results and approved knowledge are treated as data, and every tool enforces the authenticated member boundary independently of model decisions.

## Try it

1. Ask `كم رسوم عضوية الطالب؟`, then accept the assistant’s offer or select **جهّز طلب العضوية هنا**.
2. Or write `جهز لي طلب عضوية طالب student@example.test`.
3. Complete the inline draft with fictional data and a test PDF/PNG/JPG, then choose **مراجعة الطلب**.
4. Check the displayed name, email, plan, document and demo fee. Edit or cancel if needed.
5. Choose **أؤكد البيانات وأرسل الطلب التجريبي**. The real persisted `MEM-…` reference appears in the conversation.
6. Use **عرض حالة الطلب** or ask about the reference with the registered email.
7. `جهز تجديد عضويتي` prepares a renewal. `عندي مشكلة في تفعيل العضوية` prepares a support draft; the linked work task appears only after confirmation.

Automated checks cover no-write question/draft turns, consent and revision checks, required/invalid/oversized files, duplicate/concurrent confirmation, ownership/origin enforcement, cancellation/expiry, renewal validation, tool result continuation, provider fallback, tracking and local-store migration. The PostgreSQL path uses the existing adapter and has not been tested against a live database here.

## Browser verification

Verified locally on 25 November 2026: a chat request selected student membership and prefilled the supplied email; a synthetic PDF was attached locally; review displayed the exact applicant, plan, file and demo fee; confirmation persisted one application and returned a real `MEM-…` reference; its tracking view and refresh completed successfully. The action survived reloading the conversation. Mobile checks at 320px and 390px found no horizontal overflow. A support draft was reviewed and cancelled without creating a ticket. The result's tracking button remained visible above the mobile composer. Browser warnings/errors were empty during these flows. Type checking, lint, the full automated suite and the production build passed. Initial member JavaScript is 115 kB; the action editor loads on demand.
