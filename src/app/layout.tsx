import type React from "react"
import type { Metadata, Viewport } from "next"
import { Analytics } from "@vercel/analytics/next"
import { Suspense } from "react"
import { Toaster } from "sonner"
import "../index.css"
import { LanguageProvider } from "@/lib/i18n/language-context"
import { SkipToContent } from "@/components/layout/skip-to-content"
import { TopNav } from "@/components/layout/top-nav"
import { GlobalCompanion } from "@/components/assistants/global-companion"
import { PwaInstallBanner } from "@/components/pwa-install-banner"
import { PwaRegistrar } from "@/components/pwa-registrar"

export const metadata: Metadata = {
  title: "Adham AgriTech - Smart Agriculture Platform",
  description: "Adham AgriTech helps growers map fields, review dated satellite observations and weather, record field visits, and export farm reports.",
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
  themeColor: "#000000",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ar" dir="rtl" className="dark scroll-smooth" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body className="min-h-[100dvh] font-sans antialiased pb-[env(safe-area-inset-bottom)]">
        <LanguageProvider>
          <SkipToContent />
          <PwaRegistrar />
          <TopNav />
          <PwaInstallBanner />
          <Suspense fallback={null}>{children}</Suspense>
          <GlobalCompanion />
        </LanguageProvider>
        <Toaster position="top-center" richColors />
        <Analytics />
      </body>
    </html>
  )
}
