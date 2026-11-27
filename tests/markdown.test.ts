import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AnswerMarkdown from "../components/cxa/AnswerMarkdown";
const render = (text: string) => renderToStaticMarkup(createElement(AnswerMarkdown,{text}));

test("assistant Markdown displays bold Arabic text, lists, tables and code", () => {
  const html = render("**الاسم الكامل**\n\n1. البريد الإلكتروني\n2. رقم العضوية\n\n| الخدمة | الوصف |\n| --- | --- |\n| الدعم | متابعة |\n\n`MEM-123`");
  assert.match(html,/<strong>الاسم الكامل<\/strong>/);
  assert.match(html,/<ol>/); assert.match(html,/<li>البريد الإلكتروني<\/li>/);
  assert.match(html,/<table>/); assert.match(html,/<code>MEM-123<\/code>/);
  assert.ok(!html.includes("**"));
});
test("assistant Markdown cannot execute HTML, unsafe links or remote images", () => {
  const html = render('<script>alert(1)</script>\n\n<img src="https://tracker.example/pixel">\n\n[bad](javascript:alert%281%29)\n\n![picture](https://tracker.example/image.png)\n\n[reference](https://example.org/docs)');
  assert.ok(!html.includes("<script")); assert.ok(!html.includes("<img"));
  assert.ok(!html.includes('href="javascript:')); assert.ok(!html.includes("tracker.example"));
  assert.match(html,/href="https:\/\/example.org\/docs"/);
  assert.match(html,/rel="noopener noreferrer"/);
});
