import { readFile } from "node:fs/promises";
import path from "node:path";
import { jsPDF } from "jspdf";
import { DashboardReport } from "../../domain/report";
import {
  Feedback,
  feedbackStatuses,
  services,
  taskStatuses,
  urgencyLabels,
} from "../../domain/types";
import { urgencyOf } from "../../domain/operations";
let font: Promise<string> | undefined;
const date = (value: string) => new Date(value).toISOString().slice(0, 10);
export async function generatePDF(input: DashboardReport | Feedback) {
  font ??= readFile(
    path.join(process.cwd(), "public/fonts/MemberArabic.ttf"),
  ).then((buffer) => buffer.toString("base64"));
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.addFileToVFS("MemberArabic.ttf", await font);
  doc.addFont("MemberArabic.ttf", "MemberArabic", "normal");
  doc.setFont("MemberArabic");
  let y = 37;
  const header = () => {
    doc.setFillColor(8, 127, 119);
    doc.rect(0, 0, 210, 23, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setR2L(false);
    doc.text("وشقالوا | صوت العضو", 192, 15, { align: "right" });
    doc.setTextColor(32, 56, 64);
    y = 37;
  };
  header();
  const write = (text: string, size = 10, heading = false) => {
    doc.setFontSize(size);
    doc.setTextColor(heading ? 8 : 32, heading ? 108 : 56, heading ? 101 : 64);
    const lines = doc.splitTextToSize(text, 172) as string[];
    for (const line of lines) {
      if (y > 270) {
        doc.addPage();
        header();
        doc.setFontSize(size);
      }
      doc.setR2L(false);
      doc.text(line, 192, y, { align: "right" });
      y += size * 0.48 + 2;
    }
    y += heading ? 3 : 1;
  };
  const section = (title: string) => {
    y += 4;
    if (y > 255) {
      doc.addPage();
      header();
    }
    write(title, 12, true);
  };
  const recordBlock = (record: Feedback, detailed = false) => {
    section(record.analysis.summary);
    write(record.reference, 9);
    write(
      `${services[record.service]} | ${feedbackStatuses[record.status]} | الأولوية: ${urgencyLabels[urgencyOf(record)]}`,
      9,
    );
    write(`المسؤول: ${record.owner || "لم يُعيّن"}`, 9);
    write("تاريخ الاستلام", 9);
    write(date(record.createdAt), 9);
    if (record.dueAt) {
      write("موعد متابعة داخلي", 9);
      write(date(record.dueAt), 9);
    }
    if (record.details?.fullName) write(`الاسم: ${record.details.fullName}`, 9);
    if (record.details?.phone) {
      write("رقم التواصل", 9);
      write(record.details.phone, 9);
    }
    if (
      record.details?.city ||
      record.details?.district ||
      record.details?.neighborhood
    )
      write(
        `الموقع: ${[record.details.city, record.details.district, record.details.neighborhood].filter(Boolean).join(" / ")}`,
        9,
      );
    write(record.text);
    if (record.context) {
      section("الحديث المرفق");
      write(record.context);
    }
    if (detailed) {
      section("الإجابة والتوجيه");
      write(record.answer.text);
      for (const source of record.answer.citations)
        write(`المصدر: ${source.title}`, 9);
      section("سجل المتابعة");
      for (const event of record.history) {
        write(`${feedbackStatuses[event.status]}: ${event.note}`, 9);
        write(date(event.at), 8);
      }
    }
    write(
      record.demo
        ? "سجل تجريبي؛ لا يمثل حالة فعلية للجمعية."
        : "سجل فعلي ضمن البيانات المختارة.",
      8,
    );
  };
  if ("metrics" in input) {
    write("تقرير تجربة الأعضاء", 18, true);
    write("تاريخ إعداد التقرير — جميع السجلات المطابقة للفلاتر", 9);
    write(date(input.generatedAt), 9);
    write(input.warning, 9);
    section("مؤشرات العمل");
    write(
      `الملاحظات: ${input.metrics.total} | المعالجة: ${input.metrics.resolved} | الأولوية المرتفعة والحرجة: ${input.metrics.urgent} | مواعيد متابعة متأخرة: ${input.metrics.overdue}`,
      10,
    );
    write(
      `رضا الخدمة: ${input.metrics.csat === null ? "لا توجد تقييمات" : `${input.metrics.csat}%`} | عدد التقييمات: ${input.metrics.surveyCount}`,
      10,
    );
    write(
      `الفلاتر: ${
        Object.entries(input.filters)
          .map(([key, value]) => `${key}=${value}`)
          .join(" | ") || "جميع البيانات النشطة"
      }`,
      8,
    );
    section("الموضوعات المتكررة");
    input.metrics.byTopic.forEach((t) =>
      write(`${t.label}: ${t.count} ملاحظة`, 10),
    );
    section("التحسينات والأدلة");
    input.recommendations.forEach((r) => {
      write(r.title, 11, true);
      write(r.action);
      write(`المسؤول: ${r.owner} | الأدلة: ${r.evidenceIds.length}`, 9);
    });
    section("مهام المتابعة");
    input.tasks.forEach((t) => {
      write(
        `${t.title} | ${taskStatuses[t.status]} | ${t.owner || "لم يُعيّن مسؤول"}`,
        9,
      );
      if (t.dueAt) { write("موعد المتابعة", 9); write(date(t.dueAt), 9); }
    });
    section("السجلات المشمولة بالتقرير");
    input.records.forEach((r) => recordBlock(r));
  } else {
    write("تقرير طلب ومتابعته", 18, true);
    recordBlock(input, true);
  }
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(101, 119, 124);
    doc.setR2L(false);
    doc.text(`وشقالوا | نموذج مستقل | صفحة ${page} من ${pages}`, 192, 287, {
      align: "right",
    });
  }
  return new Uint8Array(doc.output("arraybuffer"));
}
