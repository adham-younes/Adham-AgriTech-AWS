export const catalogue: Record<
  string,
  { ar: [string, string]; en: [string, string]; href?: string }
> = {
  'farms-management': {
    ar: [
      'إدارة المزارع',
      'أنشئ مزرعتك، ثم أضف الحقول التابعة لها.',
    ],
    en: [
      'Farm management',
      'Create a farm to keep its fields and records together.',
    ],
    href: '/dashboard/farms',
  },
  'fields-management': {
    ar: ['إدارة الحقول', 'أضف حقلاً إلى مزرعة وسجّل حدوده لعرضه على الخريطة.'],
    en: [
      'Field management',
      'Add a field to a farm and save its boundaries for the map.',
    ],
    href: '/dashboard/fields',
  },
  'satellite-imagery': {
    ar: [
      'صور الأقمار الصناعية',
      'شاهد حدود أرضك فوق التصوير الفعلي. اختر مؤشرًا لعرض آخر قراءة مؤرخة داخل الحقل عند توفرها.',
    ],
    en: [
      'Satellite imagery',
      'Find your boundary on the imagery. When a reading is available, select an index to see how it varies across the field.',
    ],
    href: '/dashboard/fields/map',
  },
  'weather-data': {
    ar: [
      'الطقس والتوقعات',
      'اختر حقلًا وراجع وقت تحديث الحرارة وتوقعات المطر قبل ترتيب جولة المعاينة.',
    ],
    en: [
      'Weather and forecasts',
      'Check the temperature, rain forecast and update time for the field you plan to visit.',
    ],
    href: '/dashboard/weather',
  },
  'ai-assistant': {
    ar: [
      'المساعد الزراعي',
      'اسأل عن تغيّر لاحظته في الحقل، وأرفق صورة أو قراءة مؤرخة لتوضيح سؤالك.',
    ],
    en: [
      'Agricultural assistant',
      'Describe a change in your field. Include a dated reading or a photo to give your question context.',
    ],
    href: '/dashboard/ai-assistant',
  },
  'irrigation-optimization': {
    ar: [
      'إدارة الري',
      'دوّن موعد الري وكمية المياه المستخدمة لكل حقل، ثم ارجع إلى السجل عند التخطيط للرية التالية.',
    ],
    en: [
      'Irrigation management',
      'Record when each field was irrigated and how much water you applied. Review previous entries before the next irrigation.',
    ],
    href: '/dashboard/irrigation',
  },
  'crop-monitoring': {
    ar: [
      'متابعة المحاصيل',
      'دوّن ما رأيته في الزيارة وحدد ما يستحق المتابعة في الجولة القادمة.',
    ],
    en: [
      'Crop monitoring',
      'Record what you saw on a field visit and what to check when you return.',
    ],
    href: '/dashboard/crop-monitoring',
  },
  'agronomy-intelligence': {
    ar: [
      'التحليلات الزراعية',
      'راجع المصدر وتاريخ القراءة قبل استخدام المؤشرات في قرار ميداني.',
    ],
    en: [
      'Agronomy insights',
      'Review the source and observation date before using an indicator for a field decision.',
    ],
    href: '/dashboard/agronomy-insights',
  },
  dashboard: {
    ar: ['لوحة التحكم', 'راجع عدد مزارعك وحقولك وآخر ما سُجّل فيها.'],
    en: ['Dashboard', 'See your farms, fields and latest records in one place.'],
    href: '/dashboard',
  },
  marketplace: {
    ar: ['السوق الزراعي', 'واجهة عرض القوائم قيد التطوير.'],
    en: [
      'Agricultural marketplace',
      'The listings interface is under development.',
    ],
    href: '/dashboard/marketplace',
  },
  'advanced-reports': {
    ar: ['التقارير', 'تعتمد التقارير على سجلات المزرعة المتاحة للمستخدم.'],
    en: [
      'Reports',
      'Reports depend on farm records available to your account.',
    ],
    href: '/dashboard/reports',
  },
  'mobile-app': {
    ar: [
      'تطبيق الهاتف',
      'التطبيق الأصلي مخطط له. يمكن استخدام الموقع من متصفح الهاتف.',
    ],
    en: [
      'Mobile app',
      'A native app is planned. The website is available in mobile browsers.',
    ],
  },
};
