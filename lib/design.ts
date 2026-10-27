/**
 * Design tokens shared by every surface.
 *
 * Before this existed, a category was one hue in the pie chart and a different
 * hue in its own pill (INFRASTRUCTURE was violet in one and purple in the
 * other; MUNICIPALITIES disagreed with itself too). Everything colour-coded
 * now resolves through here, so a category, status or urgency reads the same
 * in a chart, a pill, a rail node and a PDF.
 */

import { Category, ComplaintStatus, UrgencyLevel } from '@/types';

/* -- Core palette ---------------------------------------------------------- */

export const palette = {
  basalt: '#0E1613',
  basaltRaised: '#16221D',
  saudi: '#006C35',
  saudiDeep: '#00542A',
  saudiLift: '#2FA96B',
  paper: '#E9EBE5',
  paperLift: '#F7F8F5',
  ink: '#1A241F',
  inkMuted: '#55625A',
  // 4.8:1 on paper-lift. The lighter grey this replaced measured 2.9:1 and
  // carried most of the small helper text on the site.
  inkFaint: '#66716B',
  line: '#D3D9CE',
  sandstone: '#A8321C',
  // Gold is inherently low-contrast on a light ground; this tone clears 4.5:1
  // as pill and label text where the brighter one did not.
  amber: '#8A5E0A',
  water: '#1F6E86',
} as const;

/* -- Complaint lifecycle --------------------------------------------------- */

/** Canonical order. The Masar rail and the admin funnel both read this. */
export const statusOrder: ComplaintStatus[] = [
  'received',
  'analyzed',
  'assigned',
  'in_progress',
  'resolved',
  'closed',
];

export const statusLabels: Record<ComplaintStatus, string> = {
  received: 'تم الاستلام',
  analyzed: 'تم التحليل',
  assigned: 'تم التوجيه',
  in_progress: 'قيد المعالجة',
  resolved: 'تم الحل',
  closed: 'مغلق',
};

/** What actually happens at each stage, in the citizen's words. */
export const statusDescriptions: Record<ComplaintStatus, string> = {
  received: 'وصل البلاغ وصدر رقم التتبع',
  analyzed: 'حُدِّدت الفئة والأولوية',
  assigned: 'وصل البلاغ إلى الجهة المختصة',
  in_progress: 'الجهة تعمل على المعالجة',
  resolved: 'انتهت المعالجة',
  closed: 'أُغلق البلاغ',
};

/**
 * A ramp, not a set of arbitrary hues: neutral → cool → teal → green tracks
 * progress toward done. `in_progress` deliberately breaks the ramp into amber
 * because it is the one state that wants an operator's attention, and `closed`
 * recedes to grey because it is archive.
 */
export const statusColors: Record<ComplaintStatus, string> = {
  received: palette.inkMuted,
  analyzed: palette.water,
  assigned: '#166F5E',
  in_progress: palette.amber,
  resolved: palette.saudi,
  closed: '#6B7772',
};

/**
 * The same ramp, lifted for legibility on the basalt slab. `received` and
 * `closed` are deliberately quiet tones, and at 9px on #0E1613 the paper-side
 * values fall under 3:1 — so the dark surfaces get brighter equivalents.
 */
export const statusColorsOnDark: Record<ComplaintStatus, string> = {
  ...statusColors,
  received: '#9AA79E',
  analyzed: '#4E9DB8',
  assigned: '#3A9E8B',
  in_progress: '#D9A03A',
  resolved: palette.saudiLift,
  closed: '#7C8981',
};

export const statusPillClass: Record<ComplaintStatus, string> = {
  received: 'bg-paper-sunk text-ink-muted',
  analyzed: 'bg-water-wash text-water',
  assigned: 'bg-saudi-wash text-[#166F5E]',
  in_progress: 'bg-amber-wash text-amber',
  resolved: 'bg-saudi-wash text-saudi',
  closed: 'bg-paper-sunk text-ink-faint',
};

/* -- Urgency --------------------------------------------------------------- */

export const urgencyLabels: Record<string, string> = {
  [UrgencyLevel.DANGEROUS]: 'خطير',
  [UrgencyLevel.HIGH]: 'مرتفع',
  [UrgencyLevel.NORMAL]: 'عادي',
  [UrgencyLevel.LOW]: 'منخفض',
};

export const urgencyColors: Record<string, string> = {
  [UrgencyLevel.DANGEROUS]: palette.sandstone,
  [UrgencyLevel.HIGH]: palette.amber,
  [UrgencyLevel.NORMAL]: palette.water,
  [UrgencyLevel.LOW]: palette.inkFaint,
};

export const urgencyPillClass: Record<string, string> = {
  [UrgencyLevel.DANGEROUS]: 'bg-sandstone-wash text-sandstone',
  [UrgencyLevel.HIGH]: 'bg-amber-wash text-amber',
  [UrgencyLevel.NORMAL]: 'bg-water-wash text-water',
  [UrgencyLevel.LOW]: 'bg-paper-sunk text-ink-muted',
};

/* -- Categories ------------------------------------------------------------ */

export const categoryLabels: Record<string, string> = {
  SERVICES: 'الخدمات',
  INFRASTRUCTURE: 'البنية التحتية',
  DEVELOPMENT_SUGGESTIONS: 'اقتراحات التطوير',
  MUNICIPALITIES: 'البلديات',
  WATER: 'المياه',
  SECURITY: 'الأمن',
  ELECTRICITY: 'الكهرباء',
  other: 'أخرى',
};

/**
 * Assigned by meaning where the subject supplies one — water is the water
 * blue, electricity the amber, security the sandstone red, municipalities the
 * national green — then filled out with distinguishable cool tones. Pills and
 * chart slices always carry their label, which is what keeps the red/green
 * pair legible for colour-blind readers.
 */
export const categoryColors: Record<string, string> = {
  SERVICES: '#6B4E7D',
  INFRASTRUCTURE: '#4C5F78',
  DEVELOPMENT_SUGGESTIONS: palette.saudiLift,
  MUNICIPALITIES: palette.saudi,
  WATER: palette.water,
  SECURITY: palette.sandstone,
  ELECTRICITY: palette.amber,
  other: palette.inkFaint,
};

export const categoryOrder: Category[] = [
  'MUNICIPALITIES',
  'INFRASTRUCTURE',
  'WATER',
  'ELECTRICITY',
  'SECURITY',
  'SERVICES',
  'DEVELOPMENT_SUGGESTIONS',
  'other',
];

/** Category colour keyed by Arabic display name, for chart data already mapped to labels. */
export const categoryColorByLabel: Record<string, string> = Object.fromEntries(
  Object.entries(categoryLabels).map(([key, label]) => [label, categoryColors[key]]),
);

export function colorForCategory(category?: string): string {
  if (!category) return palette.inkFaint;
  return categoryColors[category] ?? categoryColorByLabel[category] ?? palette.inkFaint;
}

/* -- Authorities ----------------------------------------------------------- */

export const authorityLabels: Record<string, string> = {
  'Government and Public Service Entities': 'الجهات الحكومية والخدمات العامة',
  Municipalities: 'البلديات',
  'Regional Municipal Authorities': 'أمانات المناطق',
  'Community Engagement Platforms': 'منصات المشاركة المجتمعية',
  'Water Utility': 'شركة المياه الوطنية',
  'Electricity Utility': 'الشركة السعودية للكهرباء',
  Other: 'أخرى',
};

/* -- Chart ramps ----------------------------------------------------------- */

/**
 * Ranked bars: darkest is largest, so the ramp itself carries the ordering.
 * It stops at a tone that still reads against the #F7F8F5 card — the previous
 * ramp faded to #f0fdf4 and the last three bars were effectively invisible.
 */
export const rankedRamp = [
  '#00421F',
  '#00542A',
  '#006C35',
  '#0A7D45',
  '#1A9256',
  '#2FA96B',
  '#4FBB82',
  '#6BC896',
  '#88D5AC',
];

export function rampColor(index: number, total: number): string {
  if (total <= 1) return rankedRamp[2];
  const step = Math.round((index / (total - 1)) * (rankedRamp.length - 1));
  return rankedRamp[Math.min(step, rankedRamp.length - 1)];
}

/* -- Dates ----------------------------------------------------------------- */

/**
 * `toLocaleDateString('ar-SA')` returns Arabic-Indic numerals (٢٠٢٦/٨/٢١),
 * which collides with the Western numerals used for every other figure on the
 * site — tracking codes, page numbers, stat readouts. The `-u-nu-latn`
 * extension keeps the Arabic locale formatting and swaps only the digits, so
 * one numeral system is used throughout.
 */
export function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString('ar-SA-u-nu-latn');
}

export function formatDateTime(value: string | Date): string {
  return new Date(value).toLocaleString('ar-SA-u-nu-latn', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/* -- PDF ------------------------------------------------------------------- */

/** jsPDF wants RGB triples. Same tokens, different container. */
export const pdfColors = {
  basalt: [14, 22, 19] as [number, number, number],
  saudi: [0, 108, 53] as [number, number, number],
  paper: [233, 235, 229] as [number, number, number],
  paperLift: [247, 248, 245] as [number, number, number],
  ink: [26, 36, 31] as [number, number, number],
  inkMuted: [85, 98, 90] as [number, number, number],
  line: [211, 217, 206] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};
