"use client"

import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useTranslation } from "@/lib/i18n/use-language"

export default function AboutPage() {
  const ar = useTranslation().language === "ar"
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">{ar ? "عن Adham AgriTech" : "About Adham AgriTech"}</h1>
      <Card className="glass-card">
        <CardHeader><CardTitle>{ar ? "سجل واحد من رسم الحقل إلى الزيارة" : "A field record you can return to"}</CardTitle></CardHeader>
        <CardContent className="space-y-3 leading-7">
          <p>{ar ? "صمّم أدهم يونس محمد أحمد المنصة ليجمع فريق المزرعة حدود كل حقل وصوره وملاحظاته في مكان واحد. تبدأ باسم المزرعة، ثم ترسم الأرض التي تديرها. عند فتح أي صورة، تستطيع الرجوع إلى الحقل والتاريخ اللذين تخصّهما." : "Adham Younes Mohamed Ahmed built this platform to connect field boundaries, observations and visits. Start with a farm, save the parcels you manage, and use each parcel’s record throughout the season."}</p>
          <Link className="text-primary underline" href="/solutions">{ar ? "ما الذي أستطيع عمله في حقلي؟" : "Explore field services"}</Link>
        </CardContent>
      </Card>
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="glass-card"><CardHeader><CardTitle>{ar ? "قبل زيارة الحقل" : "Before you walk the field"}</CardTitle></CardHeader>
          <CardContent className="leading-7">{ar ? "راجع تاريخ الصورة ومساحة الأرض التي أمكن قياسها. اختر بقعة تغيّر فيها الغطاء النباتي وأخرى قريبة للمقارنة. يساعدك الرصد في اختيار مكان الزيارة، وتساعدك المعاينة على تفسير الفرق." : "Check the image date and how much of your field was visible. Walk a changing patch and a nearby comparison patch. Record what you see in each so a colour change can be interpreted in its field context."}</CardContent></Card>
        <Card className="glass-card"><CardHeader><CardTitle>{ar ? "بعد المعاينة" : "After the visit"}</CardTitle></CardHeader>
          <CardContent className="leading-7">{ar ? "سجّل مرحلة المحصول وما وجدته في البقعتين. عند إعداد تقرير الحقل اختر فترة الزيارة لتقرأ ملاحظتك بجانب الصورة." : "Record the crop stage and what you found in each patch. Select the visit dates in your field report to see your notes alongside the imagery."}</CardContent></Card>
      </div>
      <section id="vision-team" className="glass-card space-y-3 rounded-xl p-5">
        <h2 className="text-xl font-semibold">{ar ? "التواصل مع فريق المنصة" : "Contact the platform team"}</h2>
        <a dir="ltr" className="me-5 inline-flex min-h-11 items-center text-primary underline" href="mailto:adham@adham-agritech.com">adham@adham-agritech.com</a>
        <a dir="ltr" className="inline-flex min-h-11 items-center text-primary underline" href="tel:+201110093730">+20 111 009 3730</a>
      </section>
    </main>
  )
}
