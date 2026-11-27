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

test("clear spoken tasks open their forms even when the agent omits its page tool", async () => {
  const { voiceTaskIntent } = await import("../services/cxa/voice-navigation");
  for (const value of ["أبغى أسجل عضوية", "أريد تقديم طلب عضوية", "نحب نسجل عضوية", "I want to apply for membership", "Sign me up"]) assert.equal(voiceTaskIntent(value), "membership_apply", value);
  for (const value of ["جدد عضويتي", "أريد تجديد العضوية", "Please renew my membership"]) assert.equal(voiceTaskIntent(value), "membership_renewal", value);
  for (const value of ["عندي مشكلة", "أريد تسجيل اقتراح", "I want to report an issue"]) assert.equal(voiceTaskIntent(value), "support_form", value);
  assert.equal(voiceTaskIntent("افتح طلباتي"), "my_requests");
  assert.equal(voiceTaskIntent("افتح أنواع العضوية"), "membership_choose");
});
test("spoken information questions and dictated fields do not redirect away from the form", async () => {
  const { voiceTaskIntent } = await import("../services/cxa/voice-navigation");
  for (const value of ["ما أنواع العضويات؟", "What are membership types?", "How do I apply?", "لا أريد تقديم طلب", "Don't open a form", "اسمي أحمد", "my name is Ahmed"]) assert.equal(voiceTaskIntent(value), null, value);
  assert.equal(voiceTaskIntent("I have a problem with my email", true), null);
  assert.equal(voiceTaskIntent("عندي مشكلة في المستند", true), null);
  assert.equal(voiceTaskIntent("افتح نموذج اقتراح", true), "support_form");
});

test("all form destinations also work when switching from another open form", async () => {
  const { voiceTaskIntent } = await import("../services/cxa/voice-navigation");
  const cases = [
    ["أبغى أقدم عضوية", "membership_apply"],
    ["افتح نموذج العضوية", "membership_apply"],
    ["I would like to apply for membership", "membership_apply"],
    ["أبي أجدد عضويتي", "membership_renewal"],
    ["Please renew my membership", "membership_renewal"],
    ["أبغى أقدم شكوى عن تجديد العضوية", "support_form"],
    ["أريد تسجيل اقتراح", "support_form"],
    ["I want to report a problem with renewing my membership", "support_form"],
    ["Open the feedback form", "support_form"],
    ["افتح أنواع العضوية للتجديد", "membership_choose"],
    ["افتح طلباتي", "my_requests"],
  ] as const;
  for (const [text, expected] of cases) assert.equal(voiceTaskIntent(text, true), expected, text);
});
test("a dictated complaint mentioning renewal stays in the description field", async () => {
  const { voiceTaskIntent } = await import("../services/cxa/voice-navigation");
  assert.equal(voiceTaskIntent("أريد تجديد العضوية لكن الموقع لا يعمل", true, "text"), null);
  assert.equal(voiceTaskIntent("I want to renew my membership but the website fails", true, "text"), null);
  assert.equal(voiceTaskIntent("افتح نموذج تجديد العضوية", true, "text"), "membership_renewal");
});

test("renewal routing waits for renewal fields instead of accepting a stale new-application form", async () => {
  const { voiceFormMatchesDestination } = await import("../services/cxa/voice-navigation");
  const application = { formType: "membership" as const, values: {kind:"new"} };
  const renewal = { formType: "membership" as const, values: {kind:"renewal"} };
  const support = { formType: "support" as const, values: {} };
  assert.equal(voiceFormMatchesDestination(application,"membership_apply"),true);
  assert.equal(voiceFormMatchesDestination(application,"membership_renewal"),false);
  assert.equal(voiceFormMatchesDestination(renewal,"membership_renewal"),true);
  assert.equal(voiceFormMatchesDestination(renewal,"membership_apply"),false);
  assert.equal(voiceFormMatchesDestination(support,"support_form"),true);
  assert.equal(voiceFormMatchesDestination(support,"membership_apply"),false);
});
