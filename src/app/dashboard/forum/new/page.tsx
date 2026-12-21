"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Loader2 } from "lucide-react"
import Link from "next/link"
import { useTranslation } from "@/lib/i18n/use-language"

export default function NewForumPostPage() {
  const { language } = useTranslation()
  const lang = language
  const [available, setAvailable] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )

  useEffect(() => {
    let active = true
    Promise.resolve(supabase.from("forum_posts").select("id").limit(0))
      .then(({error}) => { if (active) setAvailable(!error) })
      .catch(() => { if (active) setAvailable(false) })
    return () => { active = false }
  }, [supabase])

  const t = {
    ar: {
      title: "منشور جديد",
      postTitle: "عنوان المنشور",
      content: "المحتوى",
      category: "الفئة",
      cancel: "إلغاء",
      submit: "نشر",
      categories: {
        question: "سؤال",
        discussion: "نقاش",
        tip: "نصيحة",
        problem: "مشكلة",
      },
    },
    en: {
      title: "New Post",
      postTitle: "Post Title",
      content: "Content",
      category: "Category",
      cancel: "Cancel",
      submit: "Post",
      categories: {
        question: "Question",
        discussion: "Discussion",
        tip: "Tip",
        problem: "Problem",
      },
    },
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!available || loading) return
    setLoading(true)

    try {
      const formData = new FormData(e.currentTarget)
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase.from("forum_posts").insert({
        author_id: user.id,
        title: formData.get("title") as string,
        content: formData.get("content") as string,
        category: formData.get("category") as string,
        likes_count: 0,
      })

      if (error) throw error

      router.push("/dashboard/forum")
    } catch (error) {
      console.error("[v0] Error creating post:", error)
      alert(lang === "ar" ? "تعذّر نشر المنشور." : "Could not publish the post.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dashboard/forum" aria-label={lang === "ar" ? "رجوع" : "Back"}>
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">{t[lang].title}</h1>
        </div>

      </div>

      {available === false && <p role="status" className="rounded-lg border border-amber-500/40 p-3 text-sm">{lang === "ar" ? "المنتدى غير متصل حاليًا. يتعذر عرض المنشورات أو نشرها." : "The community forum is currently unavailable. Reading and publishing posts are offline."}</p>}
      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="title">{t[lang].postTitle}</Label>
            <Input id="title" name="title" required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">{t[lang].category}</Label>
            <Select name="category" required>
              <SelectTrigger id="category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(t[lang].categories).map(([key, value]) => (
                  <SelectItem key={key} value={key}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="content">{t[lang].content}</Label>
            <Textarea id="content" name="content" rows={10} required />
          </div>

          <div className="flex gap-4 justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href="/dashboard/forum">{t[lang].cancel}</Link>
            </Button>
            <Button type="submit" disabled={!available || loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t[lang].submit}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
