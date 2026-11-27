import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import VoiceTranscript from "../components/cxa/VoiceTranscript";

test("voice transcript is expanded and renders both speakers without a disclosure click", () => {
  const html = renderToStaticMarkup(React.createElement(VoiceTranscript, { connecting: false, lines: [{ speaker: "member", text: "أريد تقديم طلب عضوية" }, { speaker: "assistant", text: "أكيد، نجهّز الطلب معًا." }] }));
  assert.match(html, /role="log"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /أريد تقديم طلب عضوية/);
  assert.match(html, /أكيد، نجهّز الطلب معًا/);
  assert.doesNotMatch(html, /<details|<summary/);
});
