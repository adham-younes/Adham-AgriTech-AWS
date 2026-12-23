"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, BarChart3, Cloud, Droplets, Leaf, MessageSquare, Shield, Sprout } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useNavigationSession } from "@/components/layout/use-navigation-session"
import { useTranslation } from "@/lib/i18n/use-language"

const HERO_STEPS = ["record", "observe", "review"] as const
const FIELD_READINGS = [
  { key: "ndvi", image: "/mvp-evidence/ndvi.png" },
  { key: "radar", image: "/mvp-evidence/radar-vv.png" },
  { key: "coverage", image: "/mvp-evidence/ndvi-coverage.png" },
] as const

const STORIES = [
  { key: "irrigation", image: "/images/web/StockCake-agriculture_Images_and_Photos_1762501288.webp" },
  { key: "sensors", image: "/images/web/StockCake-Farmer_Using_Technology_1762501722.webp" },
] as const

const SYSTEM_CARDS = [
  { key: "crop_monitoring", href: "/dashboard/crop-monitoring", image: "/images/web/smart-farming-technology-stockcake.webp" },
  { key: "smart_irrigation", href: "/dashboard/irrigation", image: "/images/web/StockCake-Farmer_Using_Technology_1762501722.webp" },
  { key: "soil", href: "/dashboard/soil-analysis", image: "/images/web/StockCake-Drone_Agricultural_Monitoring_1762501699.webp" },
  { key: "assistant", href: "/dashboard/ai-assistant", image: "/images/web/StockCake-Smart_Farming_Technology_1762501220.webp" },
] as const

export default function HomePage() {
  const { t, language } = useTranslation()
  const signedIn = useNavigationSession()
  const ar = language === "ar"

  const heroStats = HERO_STEPS.map(key => ({
    key,
    label: t(`landing_home.hero.steps.${key}.label`),
    value: t(`landing_home.hero.steps.${key}.value`),
    delta: t(`landing_home.hero.steps.${key}.detail`),
  }))
  const liveMetrics = FIELD_READINGS.map(reading => ({
    ...reading,
    value: t(`landing_home.readings.${reading.key}.value`),
    title: t(`landing_home.readings.${reading.key}.title`),
    trend: t(`landing_home.readings.${reading.key}.date`),
    description: t(`landing_home.readings.${reading.key}.description`),
  }))
  const stories = STORIES.map(story => ({
    key: story.key,
    image: story.image,
    title: t(`landing_home.stories.${story.key}.title`),
    impact: t(`landing_home.stories.${story.key}.impact`),
    summary: t(`landing_home.stories.${story.key}.summary`),
    check: t(`landing_home.stories.${story.key}.check`),
  }))

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <main id="main-content" tabIndex={-1}>
        {/* Hero */}
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-8 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pb-24 lg:pt-14">
          <div className="space-y-7">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-white/55">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              {t("branding.tagline")}
            </p>
            <h1 className="text-balance text-4xl font-extrabold uppercase leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[3.6rem]">
              {t("landing.hero_title")}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-white/60 sm:text-lg">
              {t("landing.hero_subtitle")}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <Link
                href="/dashboard"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-primary px-7 text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <Sprout className="size-4" aria-hidden="true" />
                {t("landing.primary_cta")}
              </Link>
              <Link
                href="/dashboard/satellite"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-white/70 transition-colors hover:text-primary"
              >
                {t("landing.secondary_cta")}
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-sm text-white/55">
              <Link className="inline-flex min-h-10 items-center gap-1.5 transition-colors hover:text-primary" href={signedIn ? "/dashboard/fields" : "/auth/login"}>
                {signedIn ? (ar ? "حقولي" : "My fields") : t("landing.auth.login")}
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link className="inline-flex min-h-10 items-center gap-1.5 transition-colors hover:text-primary" href={signedIn ? "/dashboard/reports" : "/auth/signup"}>
                {signedIn ? (ar ? "تقارير الحقول" : "Field reports") : t("landing.auth.signup")}
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
            <dl className="grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
              {heroStats.map(stat => (
                <div key={stat.key} className="min-w-0">
                  <dt className="text-[11px] uppercase tracking-wider text-white/45">{stat.label}</dt>
                  <dd className="mt-1 text-lg font-semibold text-white sm:text-xl">{stat.value}</dd>
                  <dd className="mt-0.5 text-xs text-primary/90">{stat.delta}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[2rem] border border-white/10 bg-card shadow-glow-lg sm:aspect-[5/4] lg:aspect-[4/4.3]">
            <Image
              src="/images/web/smart-farming-technology-stockcake.webp"
              alt={t("landing_home.hero.image_alt", { fallback: "Smart farming dashboard showing satellite analysis and crop health metrics" })}
              fill
              priority
              fetchPriority="high"
              sizes="(min-width: 1024px) 44vw, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/25 to-black/5" />
            <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/55 px-4 py-3 backdrop-blur-md sm:inset-x-6 sm:bottom-6">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{t("landing_home.live.title")}</p>
                <p className="truncate text-xs text-white/55">{t("landing_home.live.subtitle")}</p>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-primary/60 text-primary" aria-hidden="true">
                <ArrowUpRight className="size-4" />
              </span>
            </div>
          </div>
        </section>

        {/* System image cards */}
        <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 lg:pb-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm text-white/45">{ar ? "منصة واحدة متكاملة" : "One connected platform"}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              {t("landing.features_title")}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/60 sm:text-lg">
              {t("landing.features_subtitle")}
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SYSTEM_CARDS.map(card => (
              <Link
                key={card.key}
                href={card.href}
                className="group relative block aspect-[4/5] overflow-hidden rounded-3xl border border-white/10 bg-card"
              >
                <Image
                  src={card.image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 24vw, (min-width: 640px) 46vw, 100vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 space-y-2 p-5">
                  <h3 className="text-xl font-bold leading-tight text-white">{t(`landing.features.${card.key}.title`)}</h3>
                  <span className="inline-flex items-center gap-2 text-xs text-white/70">
                    {ar ? "معلومات أكثر" : "More information"}
                    <span className="grid size-6 place-items-center rounded-full border border-white/40 transition-colors group-hover:border-primary group-hover:text-primary">
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                    </span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Feature grid */}
        <section className="border-y border-white/10 bg-white/[0.015]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
              <FeatureCard
                icon={<Leaf className="size-5" />}
                title={t("landing.features.crop_monitoring.title")}
                description={t("landing.features.crop_monitoring.description")}
              />
              <FeatureCard
                icon={<Droplets className="size-5" />}
                title={t("landing.features.smart_irrigation.title")}
                description={t("landing.features.smart_irrigation.description")}
              />
              <FeatureCard
                icon={<Cloud className="size-5" />}
                title={t("landing.features.weather.title")}
                description={t("landing.features.weather.description")}
              />
              <FeatureCard
                icon={<BarChart3 className="size-5" />}
                title={t("landing.features.soil.title")}
                description={t("landing.features.soil.description")}
              />
              <FeatureCard
                icon={<MessageSquare className="size-5" />}
                title={t("landing.features.assistant.title")}
                description={t("landing.features.assistant.description")}
              />
              <FeatureCard
                icon={<Shield className="size-5" />}
                title={t("landing.features.security.title")}
                description={t("landing.features.security.description")}
              />
            </div>
          </div>
        </section>

        {/* Live metrics */}
        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-24">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{t("landing_home.live.title")}</h2>
              <p className="mt-3 text-sm leading-relaxed text-white/55">{t("landing_home.live.subtitle")}</p>
            </div>
            <Link
              href="/dashboard/satellite"
              className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-white/20 px-5 text-sm font-medium text-white transition-colors hover:border-primary hover:text-primary"
            >
              {t("landing_home.live.button")}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {liveMetrics.map(metric => (
              <article key={metric.key} className="overflow-hidden rounded-3xl border border-white/10 bg-card">
                <div className="relative h-44 w-full bg-black">
                  <Image
                    src={metric.image}
                    alt={metric.title}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-contain p-4 [image-rendering:pixelated]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute bottom-3 start-4">
                    <p className="text-xs text-white/60">{metric.trend}</p>
                    <p className="text-3xl font-bold tabular-nums text-white"><bdi dir="ltr">{metric.value}</bdi></p>
                  </div>
                </div>
                <div className="space-y-3 p-5">
                  <h3 className="text-lg font-semibold text-white">{metric.title}</h3>
                  <p className="text-sm leading-relaxed text-white/55">{metric.description}</p>
                  <a className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline" href={metric.image}>
                    {t("landing_home.open_raster")}
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Stories */}
        <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 lg:pb-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary/90">{t("landing_home.impact.eyebrow")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">{t("landing_home.impact.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/55">{t("landing_home.impact.description")}</p>
          </div>
          <div className="mt-9 grid gap-5 md:grid-cols-2">
            {stories.map(story => (
              <article key={story.key} className="overflow-hidden rounded-3xl border border-white/10 bg-card">
                <div className="relative h-56 w-full sm:h-64">
                  <Image src={story.image} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />
                  <div className="absolute bottom-4 start-5 end-5">
                    <p className="text-xs text-white/60">{story.impact}</p>
                    <h3 className="text-xl font-semibold text-white">{story.title}</h3>
                  </div>
                </div>
                <div className="space-y-3 p-5 sm:p-6">
                  <p className="text-sm leading-relaxed text-white/60">{story.summary}</p>
                  <p className="border-s-2 border-primary/70 ps-3 text-sm text-white/80">{story.check}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* NDVI explainer */}
        <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 lg:pb-24">
          <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-card">
            <div className="grid md:grid-cols-2">
              <div className="relative h-64 md:h-full md:min-h-[22rem]">
                <Image
                  src="/mvp-evidence/ndvi.png"
                  alt={t("landing_home.ndvi.image_alt", { fallback: "NDVI spectral analysis showing vegetation health index" })}
                  fill
                  className="object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <div className="absolute top-4 start-4 rounded-full border border-white/15 bg-black/60 px-3 py-1 text-xs text-white/80 backdrop-blur">
                  {t("landing_home.ndvi.tip")}
                </div>
              </div>
              <div className="flex flex-col justify-center gap-5 p-7 sm:p-10">
                <h3 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{t("landing_home.ndvi.heading")}</h3>
                <p className="text-sm leading-relaxed text-white/60 sm:text-base">{t("landing_home.ndvi.description")}</p>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-white/15 px-3 py-1 text-white/70">NDVI</span>
                  <span className="rounded-full border border-white/15 px-3 py-1 text-white/70">
                    {t("landing_home.ndvi.badge_satellite", { fallback: "Satellite analytics" })}
                  </span>
                  <span className="rounded-full border border-white/15 px-3 py-1 text-white/70">IoT</span>
                </div>
                <div>
                  <Link
                    href="/knowledge-hub"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary hover:text-primary-foreground"
                  >
                    {t("landing_home.ndvi.cta")}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Field guides */}
        <section className="border-y border-white/10 bg-white/[0.015]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-24">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{t("education.title")}</h2>
              <p className="mt-3 text-sm leading-relaxed text-white/55 sm:text-base">{t("education.subtitle")}</p>
            </div>
            <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <EduCard
                title={t("education.cards.satellite.title")}
                body={t("education.cards.satellite.body")}
                imageSrc="/images/web/ai-generated-8851632.webp"
                imageAlt=""
              />
              <EduCard
                title={t("education.cards.greenhouse.title")}
                body={t("education.cards.greenhouse.body")}
                imageSrc="/images/web/smart-farming-technology-stockcake.webp"
                imageAlt=""
              />
              <EduCard
                title={t("education.cards.revolutionary.title")}
                body={t("education.cards.revolutionary.body")}
                imageSrc="/images/web/StockCake-Smart_Farming_Technology_1762501220.webp"
                imageAlt=""
              />
            </div>
            <div className="mt-9 text-center">
              <Link
                href="/learn"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-6 text-sm font-medium text-white transition-colors hover:border-primary hover:text-primary"
              >
                {t("education.more_link")}
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-4xl px-5 py-20 text-center sm:px-8 lg:py-28">
          <h2 className="text-balance text-3xl font-bold tracking-tight text-white sm:text-5xl">
            {signedIn
              ? (ar ? "تابع العمل في مزرعتك" : "Continue with your farm")
              : t("landing.cta.title")}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-white/60">
            {signedIn
              ? (ar ? "افتح سجل المزرعة واختر الحقل الذي تريد متابعته." : "Open your farm records and choose the field you want to review.")
              : t("landing.cta.subtitle")}
          </p>
          <div className="mt-8 flex justify-center">
            <Button
              asChild
              size="lg"
              className="h-12 rounded-full border border-primary bg-transparent px-8 text-sm font-bold uppercase tracking-wider text-white hover:bg-primary hover:text-primary-foreground"
            >
              <Link href={signedIn ? "/dashboard/farms" : "/dashboard"}>
                <Sprout className="me-2 size-4" aria-hidden="true" />
                {signedIn ? (ar ? "افتح سجلات المزارع" : "Open farm records") : t("landing.cta.button")}
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-5 py-7 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-xs text-white/45 sm:text-sm">
            &copy; {new Date().getFullYear()} Adham AgriTech. {t("landing_home.footer.rights")}
          </p>
          <div className="flex items-center gap-5">
            <Link href="/learn" className="inline-flex min-h-11 items-center text-xs text-white/60 transition-colors hover:text-primary sm:text-sm">
              {t("landing_home.footer.education_link")}
            </Link>
            <Link href="/data-credits" className="inline-flex min-h-11 items-center text-xs text-white/50 underline-offset-4 hover:text-white hover:underline sm:text-sm">
              {ar ? "حقوق البيانات" : "Data credits"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="bg-background p-6 sm:p-7">
      <div className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-primary">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-semibold text-white">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-white/55">{description}</p>
    </div>
  )
}

function EduCard({
  title,
  body,
  imageSrc,
  imageAlt,
}: {
  title: string
  body: string
  imageSrc: string
  imageAlt: string
}) {
  return (
    <article className="overflow-hidden rounded-3xl border border-white/10 bg-card">
      <div className="relative h-44 w-full">
        <Image
          src={imageSrc}
          alt={imageAlt}
          fill
          sizes="(min-width: 1280px) 360px, (min-width: 768px) 50vw, 100vw"
          className="object-cover"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
      </div>
      <div className="p-5 sm:p-6">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-white/55">{body}</p>
      </div>
    </article>
  )
}
