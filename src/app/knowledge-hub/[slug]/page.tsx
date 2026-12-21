import { cookies, headers } from "next/headers"
import { notFound } from "next/navigation"

import { getAllArticlesMetadata, getArticleBySlug } from "@/lib/content/articles"
import { ArticleDetail } from "./article-detail"

export function generateStaticParams() {
  return getAllArticlesMetadata().map(({ slug }) => ({ slug }))
}

export default async function KnowledgeHubArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const article = await getArticleBySlug((await params).slug)
  if (!article) notFound()

  const stored = (await cookies()).get("adham-agritech-language")?.value
  const initialLanguage = stored === "ar" || stored === "en" ? stored :
    (await headers()).get("accept-language")?.toLowerCase().startsWith("en") ? "en" : "ar"

  return <ArticleDetail metadata={article.frontmatter} bodies={article.bodies} initialLanguage={initialLanguage} />
}
