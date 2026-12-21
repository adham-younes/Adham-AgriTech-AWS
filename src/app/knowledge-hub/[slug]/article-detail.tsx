"use client"

import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"

import type { ArticleMetadata } from "@/lib/content/articles"
import { useTranslation } from "@/lib/i18n/use-language"
import styles from "./article.module.css"

type Language = "ar" | "en"
const categories: Record<string, Record<Language, string>> = {
  ai: { ar: "المساعد الذكي", en: "AI assistant" },
  crops: { ar: "دراسات المحاصيل", en: "Crop studies" },
  irrigation: { ar: "الري", en: "Irrigation" },
  ndvi: { ar: "مؤشر NDVI", en: "NDVI" },
  pests: { ar: "الآفات", en: "Pests" },
  soil: { ar: "التربة", en: "Soil" },
}

interface ArticleDetailProps {
  metadata: ArticleMetadata
  bodies: Record<Language, ReactNode>
  initialLanguage: Language
}

export function ArticleDetail({ metadata, bodies, initialLanguage }: ArticleDetailProps) {
  const { language, ready } = useTranslation()
  const locale = ready ? language : initialLanguage
  const arabic = locale === "ar"
  const title = arabic ? metadata.title_ar ?? metadata.title : metadata.title

  return (
    <main id="main-content" tabIndex={-1}>
      <article className={styles.article} lang={locale} dir={arabic ? "rtl" : "ltr"}>
        <header className="space-y-3">
          <p className="text-sm font-medium text-primary">{categories[metadata.category]?.[locale] ?? metadata.category}</p>
          <h1 className="text-balance text-3xl font-bold leading-tight text-foreground sm:text-4xl">{title}</h1>
          <p className="leading-relaxed text-muted-foreground">{arabic ? metadata.summary_ar ?? metadata.summary : metadata.summary}</p>
        </header>
        <div className="relative h-48 overflow-hidden rounded-2xl sm:h-60">
          <Image src={metadata.coverImage} alt="" fill priority fetchPriority="high" sizes="(max-width: 768px) 100vw, 720px" className="object-cover" />
        </div>
        <div className={styles.body}>{bodies[locale]}</div>
        <Link href="/knowledge-hub" className="inline-flex min-h-11 items-center rounded-sm text-primary underline underline-offset-4 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-4">
          {arabic ? "العودة إلى مكتبة المعرفة" : "Back to the knowledge hub"}
        </Link>
      </article>
    </main>
  )
}
