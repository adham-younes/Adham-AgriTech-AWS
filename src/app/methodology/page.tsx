"use client"

import Link from "next/link"
import { useTranslation } from "@/lib/i18n/use-language"
const entries = [
  { a: "حدود الحقل", e: "Which area is measured?", ar: "يُحسب المتوسط داخل الحدود المحفوظة. إذا غيّرت الحدود، راجع المساحة قبل مقارنة القراءات.", en: "The saved outline determines the area measured. Check the boundary before comparing readings across seasons." },
  { a: "الصورة والسحب", e: "How much was visible?", ar: "راجع تاريخ الصورة ونسبة الحقل الواضحة. تُستبعد السحب والظلال من المتوسط. قارن بين منطقتين واضحتين عند اختيار مكان الزيارة.", en: "Read the image date and the percentage of the field covered. Clouds and shadows are excluded. Choose clear patches for your field walk." },
  { a: "قراءة الرادار", e: "Reading radar", ar: "يتغيّر صدى الرادار مع بلل السطح وخشونته ونمو النبات. قارن قراءات من اتجاه الرصد نفسه، ثم افحص التربة في الحقل.", en: "Wet ground, a rough surface and the crop canopy all affect the radar signal. Compare passes from the same direction and check the ground." },
  { a: "تقديرات التربة", e: "Checking soil estimates", ar: "قد يشترك الحقل كله في خلية تقدير واحدة. سجّل عمق عيّنة التربة وموقعها لمعرفة ما يختلف داخل حقلك.", en: "A small field can fit within one soil-map cell. Record the location and depth of a sample to investigate local differences." },
  { a: "قبل الري", e: "Before irrigating", ar: "راجع المطر والري الأخير وافحص التربة عند الجذور. يساعد تقدير استهلاك الماء مع مرحلة نمو المحصول في التخطيط للري.", en: "Check recent rain, the last irrigation and soil at root depth. Use estimated water use for the crop’s growth stage when planning the next irrigation." },
] as const
export default function Methods() {
  const { language } = useTranslation()
  const ar = language === "ar"
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl space-y-7 px-5 py-12">
      <header className="space-y-3">
        <h1 className="text-4xl font-semibold">{ar ? "كيف نقرأ الحقل؟" : "How we read a field"}</h1>
      </header>
      {entries.map(item => (
        <section key={item.e} className="space-y-3 border-t border-border pt-6">
          <h2 className="text-2xl font-medium">{ar ? item.a : item.e}</h2>
          <p className="leading-8">{ar ? item.ar : item.en}</p>
        </section>
      ))}
      <Link className="text-primary underline" href="/dashboard/fields">
        {ar ? "اختر حقلًا لمراجعة مشاهداته" : "Choose a field to review its observations"}
      </Link>
      <div><Link className="text-sm text-muted-foreground underline" href="/data-credits">{ar ? "حقوق استخدام البيانات" : "Data credits"}</Link></div>
    </main>
  )
}
