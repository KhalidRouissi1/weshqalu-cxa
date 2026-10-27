export type VoiceLine = { speaker: "member" | "assistant"; text: string };
export function mergeVoiceLine(
  lines: VoiceLine[],
  incoming: VoiceLine,
): VoiceLine[] {
  const text = incoming.text.trim();
  if (!text) return lines;
  const previous = lines.at(-1);
  if (
    previous?.speaker === incoming.speaker &&
    (text.startsWith(previous.text) || previous.text.startsWith(text))
  ) {
    if (previous.text.startsWith(text)) return lines;
    return [...lines.slice(0, -1), { ...incoming, text }];
  }
  return [...lines, { ...incoming, text }];
}
export function voiceTranscript(lines: VoiceLine[]) {
  return lines
    .map(
      (line) =>
        `${line.speaker === "member" ? "العضو" : "المساعد"}: ${line.text}`,
    )
    .join("\n\n");
}
