"use client"
import Link from "next/link"
import { useTranslation } from "@/lib/i18n/use-language"
export default function BusinessModel() {
  const { language } = useTranslation(),
    ar = language === "ar"
  const sections = ar
    ? [
        ["تجربة الخدمة", "اختر الحقول والمحاصيل ومدة المتابعة. يحتفظ كل حقل بصوره وملاحظاته خلال الموسم."],
        ["تكلفة الاشتراك", "لم تُحدّد أسعار نهائية. لبحث اشتراك موسمي، أرسل مساحة الحقول ومدة المتابعة ونوع الدعم المطلوب."],
      ]
    : [
        ["Trying the service", "Choose the fields, crops and dates you want to follow. Each field keeps its own imagery and visit notes."],
        ["Seasonal pricing", "Final rates have yet to be set. For a seasonal enquiry, share the area you manage, the monitoring period and the support you need."],
      ]
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl space-y-7 px-5 py-12">
      <h1 className="text-4xl font-semibold">
        {ar ? "الخدمة ونموذج الاشتراك" : "Service and pricing model"}
      </h1>
      {sections.map(([title, text]) => (
        <section className="space-y-3 border-t border-border pt-5" key={title}>
          <h2 className="text-2xl font-semibold">{title}</h2>
          <p className="leading-8 text-muted-foreground">{text}</p>
        </section>
      ))}
      <Link href="/solutions" className="text-primary underline">
        {ar ? "استعرض خدمات الحقل" : "Explore the field services"}
      </Link>
    </main>
  )
}
