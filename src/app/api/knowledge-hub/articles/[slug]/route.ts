import { NextRequest, NextResponse } from "next/server"

import { getArticleSource } from "@/lib/content/articles"

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const article = getArticleSource((await params).slug)
  if (!article) return NextResponse.json({ error: "ARTICLE_NOT_FOUND" }, { status: 404 })

  const locale = request.nextUrl.searchParams.get("lang") ?? request.cookies.get("adham-agritech-language")?.value
  const language = locale === "en" ? "en" : "ar"
  return NextResponse.json({ metadata: article.metadata, body: article.bodies[language], language })
}
