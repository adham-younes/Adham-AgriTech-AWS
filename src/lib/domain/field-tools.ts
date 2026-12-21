export const observationTools = [
  { key: "optical", ar: "قراءة الغطاء النباتي", en: "Vegetation reading" },
  { key: "comparison", ar: "قارن صورتين", en: "Compare two images" },
  { key: "radar", ar: "قراءة سطح الحقل بالرادار", en: "Radar readings" },
  { key: "weather", ar: "طقس الحقل وتراكم الحرارة", en: "Weather and growing degree days" },
  { key: "soil", ar: "تقديرات خصائص التربة", en: "Modelled soil properties" },
  { key: "history", ar: "الصور والقراءات السابقة", en: "Past images and readings" },
  { key: "review", ar: "حالة الحقل", en: "Field condition" },
] as const

export const fieldWorkTools = [
  { href: "/dashboard/irrigation/planner", ar: "احسب ميزانية مياه المحصول", en: "Estimate the crop water budget" },
  { href: "/dashboard/crop-monitoring/new", ar: "سجّل زيارة للحقل", en: "Record a field visit" },
  { href: "/dashboard/reports/new?type=field_review", ar: "أعدّ تقريرًا عن الحقل", en: "Create a field report" },
] as const

export function withFieldId(href: string, fieldId: string | null) {
  if (!fieldId) return href
  const [path, query] = href.split("?")
  const params = new URLSearchParams(query)
  params.set("field_id", fieldId)
  return path + "?" + params
}

export function observationHref(key: typeof observationTools[number]["key"], fieldId: string | null) {
  return withFieldId("/dashboard/fields/observations?kind=" + key, fieldId)
}
