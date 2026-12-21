"use client"

import Link from "next/link"
import { useTranslation } from "@/lib/i18n/use-language"

const steps = [
  {
    href: "/dashboard/farms",
    ar: ["أضف مزرعتك وحدّد الحقل", "سمِّ الحقل بالاسم الذي تستخدمه في المزرعة. ارسم حدوده على الصورة أو ارفع ملف الحدود، وراجع المساحة قبل الحفظ.", "افتح المزارع"],
    en: ["Map the field you manage", "Create your farm and give each field a familiar name. Draw its outline on the image or import a boundary file. Check the area before saving.", "Open farms"],
  },
  {
    href: "/dashboard/fields/map?layer=index",
    ar: ["اقرأ الصورة قبل الزيارة", "راجع تاريخ التصوير ونسبة الحقل التي أمكن قياسها. إذا اختلف اللون بين منطقتين، استخدم مفتاح الخريطة لمعرفة ما يقيسه المؤشر، ثم اختر نقطة للمعاينة في كل منطقة.", "افتح خريطة المؤشرات"],
    en: ["Choose where to walk", "Check the image date and how much of the field was visible. Use the legend to read the colours. Pick two patches with different readings and compare them on the ground.", "Open the index map"],
  },
  {
    href: "/dashboard/crop-monitoring/new",
    ar: ["سجّل ما رأيته على الأرض", "دوّن ما لاحظته على الأوراق والتربة في كل موضع. عند متابعة الري، سجّل آخر رية أو مطر وافحص البلل عند عمق الجذور.", "سجّل زيارة للحقل"],
    en: ["Record what you find", "Describe the plants and soil at each stop. If water is a concern, note the last rain or irrigation and check the soil at rooting depth.", "Record a field visit"],
  },
  {
    href: "/dashboard/reports/new?type=field_review",
    ar: ["اجمع نتائج المتابعة", "اختَر الحقل وفترة التقرير التي تشمل تاريخ الصورة والزيارة. استخدم ملاحظاتك لتحديد ما ستراجعه في المرة القادمة.", "أعدّ تقريرًا عن الحقل"],
    en: ["Plan the follow-up", "Choose the field and a reporting period that covers both the image and your visit. Use the record to decide what to check when you return.", "Create a field report"],
  },
] as const

export default function LearnPage() {
  const { language } = useTranslation()
  return <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-5 py-12">
    <h1 className="mb-6 text-3xl font-bold sm:text-4xl">{language === "ar" ? "دليل متابعة الحقل" : "Field monitoring guide"}</h1>
    <ol className="divide-y divide-border">{steps.map(step => {
      const [title, body, action] = step[language]
      return <li key={step.href} className="max-w-prose py-5">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-2 leading-7 text-muted-foreground">{body}</p>
        <Link href={step.href} prefetch={false} className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-primary underline-offset-4">{action}</Link>
      </li>
    })}</ol>
  </main>
}
