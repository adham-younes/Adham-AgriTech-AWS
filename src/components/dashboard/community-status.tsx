"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { Card } from "@/components/ui/card"
import { useTranslation } from "@/lib/i18n/use-language"
import type { CommunityService } from "./community-availability"

export function CommunityStatus({ table, configured }: { table: CommunityService; configured: boolean }) {
  const { language } = useTranslation()
  const ar = language === "ar"
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const forum = table === "forum_posts"
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">{forum ? (ar ? "المنتدى المجتمعي" : "Community forum") : (ar ? "السوق الزراعي" : "Agricultural marketplace")}</h1>
      <Card className="space-y-4 p-5">
        <p role="status">{configured
          ? (ar ? "تعذّر تحميل هذه الخدمة حاليًا." : "This service could not be loaded.")
          : forum ? (ar ? "المنتدى غير مفعّل. يمكنك توثيق ما تلاحظه في دفتر معاينات الحقل." : "The forum is not enabled. You can record field observations in your scouting log.")
          : (ar ? "السوق غير مفعّل حاليًا. يمكنك متابعة حقولك من مساحة العمل." : "The marketplace is not enabled. Your fields are available in the workspace.")}</p>
        {configured && <button className="me-4 text-primary underline" disabled={pending} onClick={() => startTransition(() => router.refresh())}>{ar ? "إعادة المحاولة" : "Try again"}</button>}
        <Link className="text-primary underline" href={forum ? "/dashboard/crop-monitoring" : "/dashboard/fields"}>
          {forum ? (ar ? "دفتر المعاينات" : "Open scouting log") : (ar ? "فتح الحقول" : "Open fields")}
        </Link>
      </Card>
    </div>
  )
}
