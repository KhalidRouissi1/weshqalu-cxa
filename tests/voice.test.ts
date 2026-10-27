import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mergeVoiceLine,
  voiceTranscript,
  VoiceLine,
} from "../services/cxa/voice-transcript";
test("streaming voice transcripts replace partial segments without duplicating utterances", () => {
  let lines: VoiceLine[] = [];
  lines = mergeVoiceLine(lines, { speaker: "member", text: "سجلت" });
  lines = mergeVoiceLine(lines, { speaker: "member", text: "سجلت في الجمعية" });
  lines = mergeVoiceLine(lines, { speaker: "member", text: "سجلت" });
  assert.deepEqual(lines, [{ speaker: "member", text: "سجلت في الجمعية" }]);
});
test("voice transcripts preserve speaker turns and separate utterances for staff follow-up", () => {
  let lines: VoiceLine[] = [{ speaker: "member", text: "ما حالة عضويتي؟" }];
  lines = mergeVoiceLine(lines, {
    speaker: "assistant",
    text: "بانتظار التفعيل في المحاكي التجريبي.",
  });
  lines = mergeVoiceLine(lines, {
    speaker: "member",
    text: "أحتاج متابعة من الفريق",
  });
  assert.equal(lines.length, 3);
  assert.match(voiceTranscript(lines), /العضو: ما حالة عضويتي؟/);
  assert.match(voiceTranscript(lines), /المساعد: بانتظار التفعيل/);
  assert.match(voiceTranscript(lines), /العضو: أحتاج متابعة من الفريق/);
  assert.deepEqual(
    mergeVoiceLine(lines, { speaker: "assistant", text: "   " }),
    lines,
  );
});
