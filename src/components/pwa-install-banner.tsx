"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTranslation } from "@/lib/i18n/use-language"

type InstallPrompt = Event & { prompt: () => Promise<void> }
const preferenceKey = "adham-pwa-install-banner-dismissed"

export function PwaInstallBanner() {
  const { language } = useTranslation()
  const ar = language === "ar"
  const [offer, setOffer] = useState<InstallPrompt | "ios" | null>(null)

  useEffect(() => {
    try { if (localStorage.getItem(preferenceKey) === "true") return } catch {}
    const nav = navigator as Navigator & { standalone?: boolean }
    if (nav.standalone || matchMedia("(display-mode: standalone)").matches) return

    if (/iPhone|iPad|iPod/i.test(nav.userAgent) && /Safari/i.test(nav.userAgent) && !/CriOS|FxiOS|EdgiOS/i.test(nav.userAgent)) {
      setOffer("ios")
    }
    function onPrompt(event: Event) {
      try { if (localStorage.getItem(preferenceKey) === "true") return } catch {}
      event.preventDefault()
      setOffer(event as InstallPrompt)
    }
    function onInstalled() { setOffer(null) }
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  function dismiss() {
    setOffer(null)
    try { localStorage.setItem(preferenceKey, "true") } catch {}
  }
  if (!offer) return null
  return <aside aria-label={ar ? "تثبيت التطبيق" : "Install the app"} className="border-b border-border bg-card text-foreground">
    <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 text-sm">
      <p className="min-w-0 flex-1">
        {offer === "ios"
          ? (ar ? "لتثبيت أدهم أجريتك، افتح قائمة المشاركة في سفاري واختر «إضافة إلى الشاشة الرئيسية»." : "To install Adham AgriTech, open Safari’s Share menu and choose Add to Home Screen.")
          : (ar ? "أضف أدهم أجريتك إلى الشاشة الرئيسية." : "Add Adham AgriTech to your home screen.")}
      </p>
      {offer !== "ios" && <Button type="button" size="sm" variant="outline" onClick={async () => {
        try { await offer.prompt(); dismiss() } catch { setOffer(null) }
      }}>{ar ? "تثبيت" : "Install"}</Button>}
      <Button variant="ghost" size="icon" type="button" aria-label={ar ? "إغلاق اقتراح التثبيت" : "Dismiss install suggestion"} onClick={dismiss}>
        <X aria-hidden="true" />
      </Button>
    </div>
  </aside>
}
