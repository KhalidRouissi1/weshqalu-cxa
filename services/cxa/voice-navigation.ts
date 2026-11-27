export const voiceDestinations = ["membership_apply", "membership_renewal", "membership_choose", "support_form", "my_requests", "assistant"] as const;
export type VoiceDestination = (typeof voiceDestinations)[number];
export function voiceDestination(value: unknown): VoiceDestination | null {
  return typeof value === "string" && (voiceDestinations as readonly string[]).includes(value) ? value as VoiceDestination : null;
}
export function destinationForm(destination: VoiceDestination): "membership" | "support" | null {
  return destination === "membership_apply" || destination === "membership_renewal" ? "membership" : destination === "support_form" ? "support" : null;
}
