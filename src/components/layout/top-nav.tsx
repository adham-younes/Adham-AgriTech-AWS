"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Sprout, LogOut, LogIn } from "lucide-react"
import { useTranslation } from "@/lib/i18n/use-language"
import { useNavigationSession } from "./use-navigation-session"

const navigation = [
  { href: "/", ar: "الرئيسية", en: "Home" },
  { href: "/dashboard", ar: "لوحة التحكم", en: "Dashboard" },
  { href: "/dashboard/services", ar: "الخدمات", en: "Services" },
  { href: "/knowledge-hub", ar: "مكتبة المعرفة", en: "Knowledge library" },
  { href: "/learn", ar: "دليل الحقل", en: "Field guide" },
  { href: "/about", ar: "عن المنصة", en: "About" },
  ...(process.env.NEXT_PUBLIC_SHOW_PARTNERS === "true" ? [{ href: "/partners", ar: "الشراكات", en: "Partners" }] : []),
]

export function TopNav() {
  const pathname = usePathname()
  if (pathname?.startsWith("/dashboard")) return null
  return <PublicNavigation pathname={pathname ?? "/"} />
}

function PublicNavigation({ pathname }: { pathname: string }) {
  const router = useRouter()
  const { t, language, toggleLanguage } = useTranslation()
  const ar = language === "ar"
  const signedIn = useNavigationSession()

  const accountLabel = signedIn ? (ar ? "تسجيل الخروج" : "Sign out") : (ar ? "تسجيل الدخول" : "Sign in")
  const accountIcon = signedIn ? <LogOut size={16} /> : <LogIn size={16} />
  function links() {
    const destinations = navigation.flatMap(item => item.href === "/dashboard" && signedIn ? [
      item,
      { href: "/dashboard/fields/map", ar: "الخريطة", en: "Map" },
      { href: "/dashboard/fields/observations?kind=history", ar: "القراءات", en: "Readings" },
    ] : [item])
    return destinations.map(item => {
      const href = !signedIn && item.href === "/dashboard/services" ? "/solutions" : item.href
      const current = pathname === href || (href === "/knowledge-hub" && pathname?.startsWith("/knowledge-hub/"))
      const warmRoute = () => {
        if (!current && (signedIn || !href.startsWith("/dashboard"))) router.prefetch(href)
      }
      return <Link key={item.href} href={href} prefetch={false} onMouseEnter={warmRoute} onFocus={warmRoute} aria-current={current ? "page" : undefined}
        className="site-nav-link">{item[language]}</Link>
    })
  }

  return (
    <header className="relative z-40 xl:sticky xl:top-0 border-b border-white/10 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-8">
        <Link href="/" className="inline-flex min-w-0 items-center gap-2 font-bold tracking-tight" aria-label={t("branding.name")}>
          <Sprout size={18} aria-hidden="true" className="shrink-0 text-primary" />
          <span className="truncate text-sm uppercase sm:text-base" dir="ltr" translate="no">
            <span className="text-white">Adham</span> <span className="text-primary">AgriTech</span>
          </span>
        </Link>
        <nav aria-label={ar ? "التنقل الرئيسي" : "Main navigation"} className="hidden items-center gap-1 xl:flex">{links()}</nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link href={signedIn ? "/auth/logout" : "/auth/login"} prefetch={false} className="site-account-link"
            aria-label={accountLabel}>
            <span className="hidden min-[430px]:inline-flex">{accountIcon}</span><span className="hidden min-[430px]:inline">{accountLabel}</span>
            <span className="min-[430px]:hidden">{signedIn ? (ar ? "خروج" : "Exit") : (ar ? "دخول" : "Sign in")}</span>
          </Link>
          <button type="button" onClick={toggleLanguage} className="site-nav-control" aria-label={ar ? "English" : "العربية"} lang={ar ? "en" : "ar"}>{ar ? "EN" : "ع"}</button>
        </div>
      </div>
      <nav aria-label={ar ? "التنقل الرئيسي" : "Main navigation"} className="border-t border-white/10 xl:hidden">
        <div className="public-nav-grid">{links()}</div>
      </nav>
    </header>
  )
}
