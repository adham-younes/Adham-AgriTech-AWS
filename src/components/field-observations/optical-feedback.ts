const messages = {
  fields: [
    'تعذّر تحميل قائمة الحقول. أعد تحميل الصفحة.',
    'The field list could not be loaded. Reload this page.',
  ],
  field: [
    'الحقل المطلوب غير متاح في مساحة العمل. اختر حقلًا من القائمة.',
    'This field is unavailable in your workspace. Choose an accessible field.',
  ],
  auth: [
    'انتهت جلسة الدخول. سجّل الدخول مجددًا ثم افتح الحقل.',
    'Your session has expired. Sign in again and reopen this field.',
  ],
  boundary: [
    'ارسم حدود الحقل واحفظها قبل طلب الرصد.',
    'Draw and save a field boundary before requesting an observation.',
  ],
  changed: [
    'تغيّرت حدود الحقل أثناء التحليل. أعد طلب الرصد للحدود الحالية.',
    'The field boundary changed during processing. Request a new observation for the current boundary.',
  ],
  none: [
    'لم يعثر الفهرس على مشهد يتقاطع مع الحقل ضمن نافذة البحث البالغة 45 يومًا. يمكنك اختيار فترة أخرى من أداة مقارنة تاريخين.',
    'The catalogue found no intersecting acquisition in the 45-day search window. Use Compare two acquisition dates to search another period.',
  ],
  overlap: [
    'لم يغطِّ مشهد واحد تمت معاينته كامل الحدود. راجع الحدود أو ابحث عن تاريخ آخر.',
    'The acquisitions checked did not cover the full boundary in one tile. Review the boundary or try another date.',
  ],
  large: [
    'تتجاوز أبعاد الحقل حدود المعالجة المتاحة. استخدم قطعة أصغر ذات حدود صالحة.',
    'The requested raster window is too large. Select a smaller bounded parcel.',
  ],
  busy: [
    'طلب رصد لهذا الحساب قيد المعالجة. انتظر اكتماله ثم أعد المحاولة.',
    'An observation request is running for this account. Wait for it to finish before trying again.',
  ],
  timeout: [
    'انتهت مهلة قراءة المشهد. أعد المحاولة أو افتح السجل لرؤية الرصد المحفوظ.',
    'Reading the acquisition timed out. Retry or open Saved observations.',
  ],
  provider: [
    'تعذّرت قراءة الفهرس أو الحزم الفضائية. أعد المحاولة لاحقًا أو افتح الرصد المحفوظ.',
    'The catalogue or source bands could not be read. Retry later or open Saved observations.',
  ],
} as const;

const failures: Record<string, keyof typeof messages> = {
  FIELDS_UNAVAILABLE: 'fields',
  FIELD_LOOKUP_FAILED: 'fields',
  FIELD_NOT_FOUND: 'field',
  INVALID_FIELD: 'field',
  AUTH_REQUIRED: 'auth',
  FIELD_BOUNDARY_REQUIRED: 'boundary',
  FIELD_BOUNDARY_CHANGED: 'changed',
  NO_SCENE_COVERING_FIELD: 'none',
  FIELD_NOT_FULLY_COVERED: 'overlap',
  RASTER_WINDOW_TOO_LARGE: 'large',
  ANALYSIS_ALREADY_RUNNING: 'busy',
  SATELLITE_REQUEST_TIMEOUT: 'timeout',
  ANALYSIS_CANCELLED: 'timeout',
};
export function opticalError(code: string, ar: boolean) {
  return messages[failures[code] ?? 'provider'][ar ? 0 : 1];
}
export function tileCloudLabel(value: unknown, ar: boolean) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  )
    return ar ? 'غير معلن' : 'Not reported';
  return new Intl.NumberFormat(ar ? 'ar' : 'en', {
    style: 'percent',
    maximumFractionDigits: 3,
  }).format(value / 100);
}
