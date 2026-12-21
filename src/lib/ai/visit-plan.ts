function normalise(text: string) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا')
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/٫/g, '.');
}

export function asksForVisitPlan(question: string) {
  const text = normalise(question);
  return /زيار|معاين|تفق[دّ]|جول[ةه]|\b(?:visit|scout(?:ing)?|inspection|field walk)\b/.test(text) &&
    /سجل|ملاحظ|نموذج|جدول|قائمة|افحص|تحقق|\b(?:record|note|log|checklist|template|table|check|observations?)\b/.test(text);
}

// A blank scouting plan can suggest what to examine. It cannot report a completed visit.
export function unsupportedVisitFindings(reply: string, question: string) {
  const text = normalise(reply);
  const statements = text.replace(/(?:اذا|ان|عندما)\s+(?:لاحظت|وجدت|بلغت)\s+/g, ' ');
  if (/تم\s+(?:قياس|رصد|العثور|تسجيل|ملاحظة)|(?:لاحظت|لاحظنا|وجدنا|رصدنا|بلغت)\s|(?:اظهر|اظهرت)\s+(?:القراءات|القياسات)|\b(?:i|we)\s+(?:observed|found|measured|recorded|noticed)|\b(?:was|were)\s+(?:measured|observed|recorded|found)\b/.test(statements)) return true;
  const measurements = /[0-9]+(?:[.,][0-9]+)?\s*(?:[%٪°]|(?:mm|cm|kpa|ppm)\b|سم|مم|درجة|هكتار)/g;
  const supplied = new Set((normalise(question).match(measurements) ?? []).map(value => value.replace(/\s/g, '')));
  return (text.match(measurements) ?? []).some(value => !supplied.has(value.replace(/\s/g, '')));
}
