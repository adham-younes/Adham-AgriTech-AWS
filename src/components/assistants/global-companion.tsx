"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useRef, useState } from "react"
import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTranslation } from "@/lib/i18n/use-language"

const Companion = dynamic(() => import("./companion-panel"), { ssr: false })

export function GlobalCompanion() {
  const { language, t } = useTranslation()
  const [openedOnce, setOpenedOnce] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const launcher = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    try {
      localStorage.removeItem("adham-plant-report")
      localStorage.removeItem("adham-field-context")
    } catch {
      // The user may have disabled browser storage.
    }
  }, [])

  const close = useCallback(() => {
    setIsOpen(false)
    launcher.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (!isOpen) return
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [close, isOpen])

  return (
    <div className="companion-dock pointer-events-none fixed z-50 hidden flex-col items-end gap-3 md:flex">
      {openedOnce && <Companion isOpen={isOpen} onClose={close} />}
      <Button ref={launcher} type="button" size="icon"
        className="pointer-events-auto size-11 rounded-full border border-primary/60 bg-card text-primary shadow-sm hover:bg-accent hover:text-accent-foreground"
        aria-label={isOpen ? t("common.close") : t("smart_companion.launcher_label", {
          fallback: language === "ar" ? "افتح المساعد الذكي للمنصة" : "Open platform assistant",
        })}
        title={isOpen ? t("common.close") : t("smart_companion.launcher_label")}
        aria-expanded={isOpen} aria-haspopup="dialog" aria-controls={isOpen ? "platform-companion-panel" : undefined}
        onClick={() => {
          if (isOpen) close()
          else { setOpenedOnce(true); setIsOpen(true) }
        }}>
        <MessageCircle className="size-5" aria-hidden="true" />
      </Button>
    </div>
  )
}
