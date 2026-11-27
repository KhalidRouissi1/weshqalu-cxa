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

Both OpenAI and Gemini are implemented. Add keys only to the server `.env.local` or deployment secrets, then restart. The same provider selection applies to the conversation, feedback classification and administrative recommendation drafting. Documents are not sent to either model.

```dotenv
CXA_AI_PROVIDER=auto
# CXA_OPENAI_API_KEY=your-openai-key
CXA_OPENAI_MODEL=gpt-4.1-mini
# Add Gemini later, or use it on its own:
# CXA_GEMINI_API_KEY=your-gemini-key
CXA_GEMINI_MODEL=gemini-4-hydrogen
```

Uncomment only the key lines you actually configure; the example values are placeholders, not working credentials. `auto` selects OpenAI first if its key is present, otherwise Gemini if its key is present. `CXA_AI_PROVIDER=openai` or `CXA_AI_PROVIDER=gemini` selects that provider explicitly, even when both keys exist. If an explicitly selected provider has no key, the app stays in guided mode. Invalid provider names also stay in guided mode. Model names are configurable independently; Gemini’s default follows Google’s current compatibility examples. Availability depends on the supplied key and model access. Never put keys in `NEXT_PUBLIC_` variables or browser storage.

OpenAI uses the Responses API with strict function schemas and `store: false`. Gemini uses Google's documented OpenAI-compatible Chat Completions endpoint; requests and keys go directly to Google, and the adapter preserves thought-signature metadata during tool continuation. Both use the same bounded three-round task runner and allowlisted tools. Model tools cannot submit, activate, pay, administer, read files, execute shell commands or call arbitrary URLs. The existing member review and confirmation endpoints remain the only submission path.

Errors, invalid/incomplete responses and quota failures fall back visibly to guided mode. The app does **not** send a failed conversation to the other provider automatically; choose a different provider explicitly if needed. The provider HTTP budget remains 16 seconds for task planning, and structured analysis uses 15 seconds.

Neither real key is configured in this workspace, so live authentication, quota and model availability have not been verified. Provider tests use simulated replies and make no paid requests. They cover provider priority and explicit selection, Arabic/English draft preparation, structured analysis, tool IDs, reasoning/signature history, malformed responses and error fallback without duplicate submission.

Implementation references: [OpenAI function calling](https://developers.openai.com/api/docs/guides/function-calling), [Google’s OpenAI compatibility API](https://ai.google.dev/gemini-api/docs/openai).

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
