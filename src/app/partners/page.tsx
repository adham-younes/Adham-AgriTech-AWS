"use client"

import Link from "next/link"
import Image from "next/image"
import { Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTranslation } from "@/lib/i18n/use-language"

type Partner = { name: string; logo?: string; description: string; services?: string[] }
const techPartners: Partner[] = []
const agriPartners: Partner[] = []

export default function PartnersPage() {
  const { language } = useTranslation()
  const ar = language === "ar"
  const groups = [
    { title: ar ? "شركاء التكنولوجيا" : "Technology partners", partners: techPartners },
    { title: ar ? "الشركاء الزراعيون" : "Agricultural partners", partners: agriPartners },
  ]
  const publishedGroups = process.env.NEXT_PUBLIC_SHOW_PARTNERS === "true" ? groups.filter(group => group.partners.length) : []

  return <main id="main-content" tabIndex={-1} className="min-h-[100dvh] bg-background">
    <section className="relative overflow-hidden px-5 py-16 sm:py-24">
      <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent" />
      <div className="relative mx-auto max-w-4xl space-y-5 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-glow sm:text-6xl">{ar ? "التكاملات والشراكات" : "Integrations and partnerships"}</h1>
        <p className="mx-auto max-w-2xl leading-relaxed text-muted-foreground">{ar ? "للتعاون في تجربة ميدانية أو تكامل تقني، اذكر جهة عملك والمحصول أو الخدمة التي تريد اختبارها." : "For a field trial or a technical integration, tell us your organization and the crop or service you would like to test."}</p>
        <Button asChild size="lg"><a href="mailto:adham@adham-agritech.com"><Mail aria-hidden="true" />{ar ? "راسل فريق المشروع" : "Email the project team"}</a></Button>
      </div>
    </section>
    <div className="mx-auto max-w-5xl space-y-8 px-5 pb-16">
      {publishedGroups.length ? publishedGroups.map(group => <section key={group.title}>
        <h2 className="mb-4 text-2xl font-semibold">{group.title}</h2>
        <div className="grid gap-4 sm:grid-cols-2">{group.partners.map(partner => <article key={partner.name} className="glass-card rounded-2xl p-6">
          {partner.logo && <Image src={partner.logo} alt="" width={120} height={50} />}
          <h3 className="font-semibold">{partner.name}</h3><p>{partner.description}</p>
          {partner.services?.length ? <ul className="list-disc ps-5">{partner.services.map(service => <li key={service}>{service}</li>)}</ul> : null}
        </article>)}</div>
      </section>) : <section className="glass-card space-y-3 rounded-2xl p-6">
        <h2 className="text-xl font-semibold">{ar ? "دليل الشركاء" : "Partner directory"}</h2>
        <p className="text-muted-foreground">{ar ? "لا توجد أسماء منشورة حاليًا. يُضاف اسم كل جهة وشعارها بعد موافقتها على النشر." : "No partners are listed yet. Each organization approves its name and logo before publication."}</p>
      </section>}
      <Link className="inline-flex min-h-11 items-center text-primary hover:underline" href="/about#vision-team">{ar ? "تعرّف على فريق المشروع" : "Meet the project team"}</Link>
    </div>
  </main>
}
