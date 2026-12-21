"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { BookOpen, Search } from "lucide-react"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ArticleMetadata } from "@/lib/content/articles"
import { useTranslation } from "@/lib/i18n/use-language"

interface KnowledgeHubClientProps {
  articles: ArticleMetadata[]
}

const categoryLabels = {
  crops: { ar: "المحاصيل", en: "Crops" },
  soil: { ar: "التربة", en: "Soil" },
  irrigation: { ar: "الري", en: "Irrigation" },
  ndvi: { ar: "مؤشر NDVI", en: "NDVI" },
  pests: { ar: "الآفات", en: "Pests" },
  ai: { ar: "المساعد الذكي", en: "AI Assistant" },
} as const

const tagLabels = {
  soil: { ar: "التربة", en: "Soil" },
  weather: { ar: "الطقس", en: "Weather" },
  irrigation: { ar: "الري", en: "Irrigation" },
  ai: { ar: "ذكاء اصطناعي", en: "AI" },
  assistant: { ar: "المساعد", en: "Assistant" },
  operations: { ar: "العمليات", en: "Operations" },
  sensors: { ar: "الحساسات", en: "Sensors" },
  automation: { ar: "الأتمتة", en: "Automation" },
  satellite: { ar: "الأقمار الصناعية", en: "Satellite" },
  sentinel: { ar: "صور الحقل", en: "Field imagery" },
  vegetation: { ar: "الغطاء النباتي", en: "Vegetation" },
  "ai-assistant": { ar: "المساعد الذكي", en: "AI Assistant" },
  vision: { ar: "الرؤية الحاسوبية", en: "Vision" },
} as const

const categoryFilters = [
  { key: "all", label: { ar: "الكل", en: "All" } },
  ...Object.entries(categoryLabels).map(([key, value]) => ({
    key,
    label: value,
  })),
]

export function KnowledgeHubClient({ articles }: KnowledgeHubClientProps) {
  const { language } = useTranslation()
  const isArabic = language === "ar"
  const [{ query, category }, setFilters] = useState({ query: "", category: "all" })

  useEffect(() => {
    function readFilters() {
      const params = new URLSearchParams(window.location.search)
      const categoryParam = params.get("category") ?? ""
      setFilters({
        query: params.get("q") ?? "",
        category: categoryFilters.some(item => item.key === categoryParam) ? categoryParam : "all",
      })
    }
    readFilters()
    window.addEventListener("popstate", readFilters)
    return () => window.removeEventListener("popstate", readFilters)
  }, [])

  function updateFilters(nextQuery: string, nextCategory: string, addHistoryEntry = false) {
    const url = new URL(window.location.href)
    if (nextQuery) url.searchParams.set("q", nextQuery)
    else url.searchParams.delete("q")
    if (nextCategory !== "all") url.searchParams.set("category", nextCategory)
    else url.searchParams.delete("category")
    if (url.href !== window.location.href) {
      if (addHistoryEntry) window.history.pushState(null, "", url)
      else window.history.replaceState(null, "", url)
    }
    setFilters({ query: nextQuery, category: nextCategory })
  }

  const resolveTitle = (article: ArticleMetadata) => isArabic ? article.title_ar ?? article.title : article.title
  const resolveSummary = (article: ArticleMetadata) => isArabic ? article.summary_ar ?? article.summary : article.summary
  const term = query.trim().toLowerCase()
  const filtered = articles.filter(article => {
    if (category !== "all" && article.category !== category) return false
    if (!term) return true
    const keywords = [article.title, article.title_ar, article.summary, article.summary_ar, ...article.tags]
    for (const tag of article.tags) {
      const labels = tagLabels[tag as keyof typeof tagLabels]
      if (labels) keywords.push(labels.ar, labels.en)
    }
    return keywords.join(" ").toLowerCase().includes(term)
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">{isArabic ? "مكتبة المعرفة" : "Field knowledge library"}</h1>

        </div>

      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2 flex-wrap pb-1">
          {categoryFilters.map((cat) => (
            <Button
              key={cat.key}
              variant={category === cat.key ? "default" : "ghost"}
              size="sm"
              aria-pressed={category === cat.key}
              className="min-h-11"
              onClick={() => updateFilters(query, cat.key, true)}
            >
              {isArabic ? cat.label.ar : cat.label.en}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Search aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
          <Input
            id="article-search" name="q" type="search" autoComplete="off"
            aria-label={isArabic ? "ابحث في المكتبة" : "Search the library"}
            placeholder={isArabic ? "ابحث بالمحصول أو الموضوع" : "Search by crop or topic"}
            value={query}
            onChange={(event) => updateFilters(event.target.value, category)}
            className="h-11 max-w-sm"
          />

        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {!filtered.length && <div className="glass-card space-y-3 rounded-2xl p-5 md:col-span-2" role="status">
          <p>{isArabic ? "لا توجد مقالات تطابق هذا البحث." : "No articles match this search."}</p>
          <Button variant="outline" onClick={() => updateFilters("", "all", true)}>{isArabic ? "عرض كل المقالات" : "Show all articles"}</Button>
        </div>}
        {filtered.map((article) => (
          <Link key={article.slug} className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary" href={`/knowledge-hub/${article.slug}`}>
            <Card className="p-5 hover:border-primary transition-colors cursor-pointer h-full flex flex-col">
              <div className="mb-3 flex items-center gap-2">
                <BookOpen aria-hidden="true" className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="text-lg font-semibold">{resolveTitle(article)}</h2>

                </div>
              </div>
              <p className="text-sm text-muted-foreground flex-1">{resolveSummary(article)}</p>

            </Card>
          </Link>
        ))}
      </div>

    </div>
  )
}
