import { db } from '@/lib/db';

type NewCall = {
  id: number;
  summary: string;
  reason_of_call: string;
  category: string;
  authority: string;
  city?: string | null;
  neighborhood?: string | null;
};

const STOP_WORDS = new Set([
  'في', 'من', 'على', 'الى', 'إلى', 'عن', 'هذا', 'هذه', 'هناك', 'تم', 'مع', 'او', 'أو',
  'the', 'a', 'an', 'in', 'on', 'at', 'and', 'or', 'is', 'are', 'of', 'to', 'for',
  'بلاغ', 'مشكلة', 'شكوى', 'يوجد', 'توجد', 'please', 'issue', 'problem',
]);

const normalize = (value: string) => value
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[\u064B-\u065F\u0670]/g, '')
  .replace(/[إأآ]/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ى/g, 'ي')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const tokens = (value: string) => new Set(
  normalize(value).split(' ').filter((word) => word.length > 2 && !STOP_WORDS.has(word))
);

const ngrams = (value: string, size = 3) => {
  const compact = normalize(value).replace(/\s/g, '');
  const grams = new Set<string>();
  for (let index = 0; index <= compact.length - size; index += 1) {
    grams.add(compact.slice(index, index + size));
  }
  return grams;
};

const overlap = (left: Set<string>, right: Set<string>) => {
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  left.forEach((item) => {
    if (right.has(item)) intersection += 1;
  });
  return intersection / (left.size + right.size - intersection);
};

const similarity = (left: string, right: string) => (
  overlap(tokens(left), tokens(right)) * 0.7 + overlap(ngrams(left), ngrams(right)) * 0.3
);

const categoryGuidance: Record<string, { root: string; recommendation: string }> = {
  WATER: {
    root: 'يرجح وجود خلل متكرر في شبكة المياه أو نقطة توزيع مشتركة ضمن النطاق الجغرافي للبلاغات.',
    recommendation: 'فحص الشبكة ميدانيًا، مقارنة مواقع البلاغات بخريطة الأنابيب، ثم تنفيذ معالجة موحدة بدل إغلاق كل بلاغ منفردًا.',
  },
  ELECTRICITY: {
    root: 'يشير النمط إلى عطل مشترك محتمل في المغذي أو المحول أو شبكة الإنارة ضمن المنطقة المتأثرة.',
    recommendation: 'توجيه فريق فني لفحص نقطة التغذية المشتركة ومراجعة سجل الأعطال قبل تنفيذ إصلاح جذري ومراقبة المنطقة.',
  },
  MUNICIPALITIES: {
    root: 'تجمع البلاغات مكانيًا وموضوعيًا يرجح قصورًا متكررًا في الصيانة أو جدولة الخدمة البلدية.',
    recommendation: 'فتح أمر معالجة موحد للمنطقة، تحديد أصل الخلل ميدانيًا، وربط البلاغات المتأثرة به حتى اكتمال المعالجة.',
  },
  SECURITY: {
    root: 'تكرار البلاغات في نطاق واحد قد يدل على بؤرة خطر تحتاج تقييمًا ميدانيًا موحدًا.',
    recommendation: 'تصعيد المجموعة فورًا للجهة الأمنية المختصة مع مشاركة الموقع والتسلسل الزمني للبلاغات للتحقق واتخاذ الإجراء.',
  },
  INFRASTRUCTURE: {
    root: 'يرجح أن البلاغات ناتجة عن أصل واحد في عنصر بنية تحتية مشترك أو أعمال صيانة غير مكتملة.',
    recommendation: 'إجراء فحص هندسي موحد وتحديد نطاق الإصلاح، مع مراقبة المؤشر بعد التنفيذ للتأكد من عدم تكرار المشكلة.',
  },
  SERVICES: {
    root: 'يشير التكرار إلى تعثر في إجراء خدمي مشترك أو نقص في القدرة التشغيلية في المنطقة.',
    recommendation: 'مراجعة رحلة الخدمة ونقطة التعثر، ثم تعديل الإجراء أو توزيع الموارد ومراقبة زمن الاستجابة.',
  },
};

export const detectAndRegisterDuplicates = async (call: NewCall) => {
  const candidates = await db.getDuplicateCandidates(call.category, call.id);
  const newText = `${call.summary} ${call.reason_of_call}`;

  const matches = candidates
    .map((candidate: any) => {
      const textScore = similarity(newText, `${candidate.summary || ''} ${candidate.reason_of_call || ''}`);
      const sameCity = Boolean(call.city && candidate.city && normalize(call.city) === normalize(candidate.city));
      const sameNeighborhood = Boolean(
        call.neighborhood && candidate.neighborhood && normalize(call.neighborhood) === normalize(candidate.neighborhood)
      );
      const score = textScore + (sameCity ? 0.12 : 0) + (sameNeighborhood ? 0.16 : 0);
      return { ...candidate, score };
    })
    .filter((candidate: any) => candidate.score >= 0.42)
    .sort((left: any, right: any) => right.score - left.score)
    .slice(0, 20);

  if (!matches.length) return null;

  const existingGroup = matches.find((candidate: any) => candidate.duplicate_group)?.duplicate_group;
  const oldestId = Math.min(call.id, ...matches.map((candidate: any) => Number(candidate.id)));
  const groupKey = existingGroup || `PRB-${call.category}-${oldestId}`;
  const guidance = categoryGuidance[call.category] || {
    root: 'تشابه مضمون البلاغات وموقعها وتوقيتها يشير إلى سبب تشغيلي مشترك يحتاج تحققًا ميدانيًا.',
    recommendation: 'دمج البلاغات في حالة مشكلة واحدة، التحقق من السبب ميدانيًا، ثم تنفيذ معالجة موحدة ومراقبة النتيجة.',
  };

  await db.setDuplicateInsight({
    callId: call.id,
    matchingIds: matches.map((candidate: any) => Number(candidate.id)),
    groupKey,
    category: call.category,
    authority: call.authority,
    city: call.city || matches[0]?.city || undefined,
    title: call.summary,
    rootCause: guidance.root,
    recommendation: guidance.recommendation,
  });

  return { groupKey, matches: matches.length + 1 };
};
