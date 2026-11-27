# Member voice calls

The member voice view uses Hamsa Web SDK 0.7.0. Tapping either voice entry starts the call directly after microphone permission; no second start button is required. The expanded live transcript shows both speakers at a readable size, with pause, resume and end controls. Closing the voice panel ends the call. The app does not impose a call-count cap or a five-minute duration limit.

## Configuration

Set `CXA_HAMSA_API_KEY` (a server secret key), `CXA_HAMSA_AGENT_ID`, and `CXA_SESSION_SECRET` in the server environment. No Hamsa key belongs in a `NEXT_PUBLIC_` variable. Use Limited access with the Calls only preset and restrict the key to the selected agent. `agents:call` is the permission required for call-token creation. A project ID is unnecessary because the key identifies its project.

The server calls `POST https://api.tryhamsa.com/v1/voice-agents/call-token` with its secret, the configured agent ID and the authenticated member ID as `callerKey`. The browser receives only a single-use `ct_` token, valid for about 30 seconds, and passes it to the SDK through a callback at call start. The SDK manages its room and call lifecycle using the scoped call credentials. Without a version or environment override, Hamsa runs what production serves for that agent.

Application routes:

- `GET /api/cxa/voice/config`: member-only availability, agent ID and approved knowledge/membership context. No credentials.
- `POST /api/cxa/voice/call-token`: member-only, same-origin and throttled. Client agent, caller, project and version overrides are ignored. Responses are not cached.

Legacy keys use the authenticated room proxy; newer sk_ keys use server-minted call tokens. A fresh legacy call retires an owned stale room instead of returning a 409 from a leftover cookie. The client also ends its owned legacy room on end or close. Only a new token response replaces the grant cookie, so delayed cleanup responses cannot erase a newer call session. Hamsa processes audio and may retain call records according to the account settings. The live transcript remains in the current member view; staff follow-up is submitted only when the member explicitly requests it. Voice form-filling tools are a separate application integration and are not enabled by API key permissions alone.

## Verification

Automated tests mock Hamsa to verify authorization, fixed agent and member identity, hidden server credentials, malformed tokens, provider failures, repeated reconnects, stale-room replacement and transcript merging. A real server-side smoke check on 2026-11-27 returned HTTP 201 with a call token for the configured agent. This check did not start a microphone call. A live conversation still requires testing in the user's browser with microphone permission.

References: [Start calls](https://docs.tryhamsa.com/developers/sdks/web-sdk/start-calls), [Create call token](https://docs.tryhamsa.com/api-reference/endpoint/create-call-token).

## Forms stay visible during voice assistance

Voice opens a compact toolbar alongside the current page. Membership application forms, assistant drafts, and manual support forms register their currently editable fields with the voice controller. The caller can dictate a labeled value or focus a field. Updates use React form state, highlight changed fields, and retain manual editing and selected documents. Read-only references, files and submit controls are never exposed as editable voice fields. Changing pages keeps the call alive and changes the active form; reviewed, submitted, cancelled or unmounted forms are removed from voice targeting.

The selected Hamsa agent has two page tools: `get_current_form` and `fill_form_field`. Its backed-up draft is instructed to stay on the current page, ask one field at a time, and let the caller review and submit themselves. Server-only `CXA_HAMSA_VERSION_REF` can pin calls to that draft or a published version. Local `.data/backups/` contains private agent snapshots and the created tool IDs. `scripts/configure-hamsa-forms.mjs` prepares the selected draft without publishing or changing other agents.

The configured draft expires after seven days unless published or refreshed in Hamsa. Publish the reviewed draft through Hamsa before using this setup beyond that period, then remove the draft pin or replace it with the published version ID.

## Voice navigation

The `open_member_page` page tool understands task intent through the Hamsa agent and opens only one of six allowed destinations: new membership, renewal, membership comparison, a support form, requests, or general assistance. The voice toolbar stays mounted across navigation. The tool waits for the selected form to register and returns its current fields; the agent then reads and fills that form using caller-supplied details. Arbitrary URLs, administration, submission, payments and approval are not navigation destinations. Informational questions do not navigate automatically.
