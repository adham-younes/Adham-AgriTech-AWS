"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useTranslation } from "@/lib/i18n/use-language"

export default function NotFound() {
  const { language } = useTranslation()
  const arabic = language === "ar"
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto flex min-h-[70dvh] max-w-lg flex-col justify-center gap-4 px-5 py-12">
      <p className="text-sm text-muted-foreground" dir="ltr">404</p>
      <h1 className="text-3xl font-semibold text-foreground">{arabic ? "الصفحة غير موجودة" : "Page not found"}</h1>
      <p className="text-muted-foreground">
        {arabic ? "تحقق من عنوان الرابط أو ارجع إلى الصفحة الرئيسية." : "Check the address or return to the home page."}
      </p>
      <Button asChild className="w-fit"><Link href="/">{arabic ? "الصفحة الرئيسية" : "Home"}</Link></Button>
    </main>
  )
}
