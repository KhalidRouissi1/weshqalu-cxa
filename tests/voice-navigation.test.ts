import assert from "node:assert/strict";
import { test } from "node:test";
import { destinationForm, voiceDestination, voiceDestinations } from "../services/cxa/voice-navigation";

test("voice navigation accepts only the supported member destinations", () => {
  for (const value of voiceDestinations) assert.equal(voiceDestination(value), value);
  for (const value of ["/admin", "https://example.test", "javascript:alert(1)", "submit", "approve", "payment", "delete", null, {}, 1]) assert.equal(voiceDestination(value), null);
});
test("application and renewal navigation wait for membership fields, while support waits for support fields", () => {
  assert.equal(destinationForm("membership_apply"), "membership");
  assert.equal(destinationForm("membership_renewal"), "membership");
  assert.equal(destinationForm("support_form"), "support");
  for (const value of ["membership_choose", "my_requests", "assistant"] as const) assert.equal(destinationForm(value), null);
});
