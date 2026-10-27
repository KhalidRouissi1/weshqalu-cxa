# Live voice restored

The member home includes **تحدّث مع وشقالوا** and a microphone beside the composer. Opening the voice view does not start recording. **بدء المكالمة** requests microphone permission and starts a real Hamsa WebRTC conversation, with live member/assistant transcript, speaking/listening states, pause/resume, end/cancel, and a five-minute limit. Leaving the view ends the call.

After ending, members can explicitly send the discussion for staff follow-up. Questions and calls do not automatically create tickets. The transcript is retained in the current member view until another call begins; only explicit follow-up persists it in the app's request store. Hamsa processes the audio and may retain call records according to its account configuration.

## Configuration

Set `CXA_HAMSA_API_KEY` and `CXA_HAMSA_AGENT_ID` on the server alongside `CXA_SESSION_SECRET`. The local demo is configured using the existing Hamsa account and a **new, separate association demo agent**; the Tabuk agent remains unchanged. The agent prompt is in `voice/agent-prompt.txt`.

Each call receives approved knowledge and authenticated membership status through `member_context`. The voice agent is instructed to identify demo information, avoid unverified policies/deadlines, and direct the member to the on-screen follow-up button. It cannot itself create tickets or modify membership. Generative voice answers still require human review of prompt adherence before production use.

The SDK uses a same-origin authenticated server proxy. The real API key never goes to the client. Provider tokens are limited to their room, and signed HTTP-only grants bind initialization/termination to the member, call, job, and room. Client-supplied agent selection, context, and tools are ignored. Calls have per-member process-local throttles; deployments need gateway-level limits.

SDK endpoints exposed through `/api/cxa/voice`:

- `GET /config`: configuration availability only; no credentials.
- `POST /v1/voice-agents/room/participant-token`: member-only room grant with application-generated call ID.
- `POST /v1/voice-agents/room/conversation-init`: only the granted job, with server-owned context and voice enabled.
- `DELETE /v1/voice-agents/room/destroy`: only the granted room.
- `POST /end`: cleanup scoped to the granted call ID.

## Verification

69 automated tests pass, including provider failure, member authorization, hidden credentials, context isolation, job/room/call ownership, cleanup, and streaming transcript merging. Provider requests in these tests are mocked. The configured dedicated agent was created using the provider's management API. A real provider smoke check returned HTTP 200 for participant-token creation, conversation initialization, and room cleanup using synthetic context and no microphone connection; see `voice-provider-check.json`. Browser checks verify the visible voice entry and ready screen; a live microphone conversation must be tested by the user after granting microphone permission. No claim of acoustic end-to-end validation is made.

References: [Hamsa SDK](https://docs.tryhamsa.com/developers/sdks/voice-agents-web-sdk), [agent API](https://docs.tryhamsa.com/api-reference/endpoint/create-voice-agent-v2). SDK proxy payloads follow the installed package's version 0.5.2 source and types. The provider currently accepts `STATIC` for the fixed greeting, despite an older API example showing `TEXT`.
