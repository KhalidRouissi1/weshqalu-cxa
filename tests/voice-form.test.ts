import assert from "node:assert/strict";
import { test } from "node:test";
import { extractVoiceFields, fieldAskedAbout, membershipVoiceFields, supportVoiceFields, voiceFieldValue } from "../services/cxa/voice-form";

test("Arabic and English utterances fill multiple explicitly named fields", () => {
  assert.deepEqual(extractVoiceFields("My name is Jane Doe and my email is jane@example.test",membershipVoiceFields), {fullName:"Jane Doe",email:"jane@example.test"});
  assert.deepEqual(extractVoiceFields("اسمي أحمد محمد وبريدي ahmad@example.test",membershipVoiceFields),{fullName:"أحمد محمد",email:"ahmad@example.test"});
});
test("dictation follows the clicked field or the field the assistant asked about", () => {
  assert.equal(fieldAskedAbout("ما الاسم الكامل؟",membershipVoiceFields),"fullName");
  assert.equal(fieldAskedAbout("وش اسمك؟",membershipVoiceFields),"fullName");
  assert.equal(fieldAskedAbout("تمت تعبئة الاسم الكامل. ما البريد الإلكتروني؟",membershipVoiceFields),"email");
  assert.equal(fieldAskedAbout("تمت تعبئة الاسم الكامل",membershipVoiceFields),null);
  assert.equal(fieldAskedAbout("What is your email address?",membershipVoiceFields),"email");
  assert.deepEqual(extractVoiceFields("سارة علي",membershipVoiceFields,"fullName"),{fullName:"سارة علي"});
  assert.deepEqual(extractVoiceFields("sara at example dot com",membershipVoiceFields,"email"),{email:"sara@example.com"});
  assert.deepEqual(extractVoiceFields("٠٥٠ ١٢٣ ٤٥٦٧",supportVoiceFields,"phone"),{phone:"0501234567"});
});
test("explicit field labels take priority over previous focus and preserve unspecified fields", () => {
  assert.deepEqual(extractVoiceFields("my email is new@example.test",membershipVoiceFields,"fullName"),{email:"new@example.test"});
  assert.deepEqual(extractVoiceFields("المشكلة هي لم يصل تأكيد التسجيل",supportVoiceFields,"fullName"),{text:"لم يصل تأكيد التسجيل"});
});
test("unknown fields, invalid values, and submission commands cannot trigger form actions", () => {
  assert.deepEqual(extractVoiceFields("yes",membershipVoiceFields,"fullName"),{});
  assert.deepEqual(extractVoiceFields("أرسل",membershipVoiceFields,"fullName"),{});
  assert.deepEqual(extractVoiceFields("not an email",membershipVoiceFields,"email"),{});
  assert.deepEqual(extractVoiceFields("anything",membershipVoiceFields,"document"),{});
  assert.deepEqual(extractVoiceFields("anything",membershipVoiceFields),{});
  assert.equal(voiceFieldValue(membershipVoiceFields[0],"a".repeat(121)),null);
  assert.equal(voiceFieldValue(membershipVoiceFields[2],"administrator"),null);
  assert.equal(voiceFieldValue(membershipVoiceFields[2],"طالب"),"student");
});
test("only the currently visible editable fields can receive dictated values", () => {
  const renewalHidden = membershipVoiceFields.filter(f=>f.key!=="membershipNumber");
  assert.deepEqual(extractVoiceFields("membership number is DEMO-2026",renewalHidden),{});
  assert.deepEqual(extractVoiceFields("نوع العضوية طالب",membershipVoiceFields),{plan:"student"});
});

test("direct voice tool values are cleaned before any field update", () => {
  const name = membershipVoiceFields.find(f => f.key === "fullName")!;
  const description = supportVoiceFields.find(f => f.key === "text")!;
  assert.equal(voiceFieldValue(name,"my name is Ahmed"),"Ahmed");
  assert.equal(voiceFieldValue(name,"أنا اسمي أحمد"),"أحمد");
  assert.equal(voiceFieldValue(name,"الاسم الكامل هو أحمد محمد"),"أحمد محمد");
  assert.equal(voiceFieldValue(description,"My problem is the confirmation email never arrived"),"the confirmation email never arrived");
  assert.equal(voiceFieldValue(description,"مشكلتي هي لم يصل تأكيد التسجيل"),"لم يصل تأكيد التسجيل");
  for(const prefix of ["my","my name","my name is"]) assert.equal(voiceFieldValue(name,prefix),null);
  for(const prefix of ["my","my problem","my problem is","مشكلتي هي"]) assert.equal(voiceFieldValue(description,prefix),null);
});
test("support categories cannot accept membership plan values", () => {
  const service = supportVoiceFields.find(f=>f.key==="service")!;
  assert.deepEqual(service.options!.map(o=>o.value),["membership","events","services","support"]);
  for(const value of ["student","professional","organization","عضوية الطالب"]) assert.equal(voiceFieldValue(service,value),null);
  assert.equal(voiceFieldValue(service,"الفعاليات"),"events");
});

test("questions about service choices do not overwrite the current description", () => {
  assert.deepEqual(extractVoiceFields("What are the available services?",supportVoiceFields,"text"),{});
  assert.deepEqual(extractVoiceFields("وش الخيارات المتاحة؟",supportVoiceFields,"text"),{});
  assert.deepEqual(extractVoiceFields("My problem is why was my application rejected?",supportVoiceFields,"text"),{text:"why was my application rejected"});
});

test("renewal and support forms accept their own fields and ignore fields from other forms", () => {
  assert.deepEqual(extractVoiceFields("رقم العضوية DEMO-2026", membershipVoiceFields), {membershipNumber:"DEMO-2026"});
  assert.deepEqual(extractVoiceFields("الخدمة الفعاليات", supportVoiceFields), {service:"events"});
  assert.deepEqual(extractVoiceFields("المدينة الرياض", supportVoiceFields), {city:"الرياض"});
  assert.deepEqual(extractVoiceFields("membership number is DEMO-2026", supportVoiceFields), {});
  assert.deepEqual(extractVoiceFields("الخدمة الفعاليات", membershipVoiceFields), {});
});
