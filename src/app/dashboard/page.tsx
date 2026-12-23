import { FieldMapLinks } from "@/components/maps/field-map-links"
import type { ReactNode } from "react"
import Link from "next/link"
import { savedFieldBoundary } from "@/lib/maps/saved-field-boundary"
import { cookies, headers } from "next/headers"
import { dashboardVegetation } from "./vegetation-summary"
import { loadWorkspaceAlerts } from "@/lib/supabase/workspace-alerts"
import { canWrite } from "@/lib/supabase/mvp-data"
import { resolveTenantScope } from "@/lib/supabase/tenant-scope"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Sprout,
  MapPin,
  Droplets,
  AlertTriangle,
  Bot,
  ClipboardList,
  Leaf,
  TrendingUp,
} from "lucide-react"
import { demoWorkgroups } from "@/lib/domain/workgroups"
import { WorkgroupChannelCard } from "@/components/dashboard/workgroup-channel-card"
import { TaskPlannerCard } from "@/components/dashboard/task-planner-card"
import { WeatherWidget } from "@/components/dashboard/weather-widget"
const MAX_DASHBOARD_FIELDS = 12

type Lang = "ar" | "en"

async function detectLanguage(): Promise<Lang> {
  // Respect app language cookie if present; else fall back to Accept-Language
  try {
    const jar = await cookies()
    const stored = jar.get("adham-agritech-language")?.value
    if (stored === "en" || stored === "ar") return stored
  } catch (error) {
    if (error && typeof error === "object" && (error as { digest?: string }).digest === "DYNAMIC_SERVER_USAGE") throw error
  }
  try {
    const h = await headers()
    const al = h.get("accept-language")?.toLowerCase() || ""
    if (al.startsWith("en")) return "en"
  } catch { }
  return "ar"
}

const STRINGS: Record<Lang, Record<string, string>> = {
  ar: {
    dash_title: "لوحة التحكم الرئيسية",
    dash_subtitle: "راجع حدود حقولك، وصورها المؤرخة، وما سُجّل فيها من زيارات وعينات تربة.",
    stats_fields: "الحقول",
    stats_farms: "المزارع",
    stats_productivity: "متوسط مؤشر الغطاء النباتي (NDVI)",
    stats_visits: "الزيارات الميدانية المسجّلة",
    stats_soil: "عينات التربة المسجّلة",
    empty_hint: "أنشئ مزرعتك الأولى، ثم أضف حقلًا وحدّد حدوده على الخريطة.",
    manage_farms: "إنشاء مزرعتي الأولى",
    add_field: "إضافة حقل",
  },
  en: {
    dash_title: "Main Dashboard",
    dash_subtitle: "Review field boundaries, dated imagery, scouting visits and recorded soil samples.",
    stats_fields: "Fields",
    stats_farms: "Farms",
    stats_productivity: "Mean vegetation index (NDVI)",
    stats_visits: "Recorded scouting visits",
    stats_soil: "Recorded soil samples",
    empty_hint: "Create your first farm, then add a field and mark its boundary.",
    manage_farms: "Create my first farm",
    add_field: "Add field",
  },
}

export default async function DashboardPage() {
  const [lang, scope] = await Promise.all([detectLanguage(), resolveTenantScope()])
  const t = STRINGS[lang]
  const { supabase, tenantIds } = scope
  const noRows = { data: [], count: 0, error: null }
  const [farmCount, fieldResult, alerts, visits, samples] = await Promise.all([
    tenantIds.length ? supabase.from("farms").select("id", { count: "exact", head: true }).in("tenant_id", tenantIds) : noRows,
    tenantIds.length ? supabase.from("fields").select("id,tenant_id,name,geometry,centroid_lat,centroid_lng", { count: "exact" }).in("tenant_id", tenantIds).order("updated_at", { ascending: false }).limit(MAX_DASHBOARD_FIELDS) : noRows,
    loadWorkspaceAlerts(scope, 5),
    tenantIds.length ? supabase.from("field_scouting_notes").select("id", { count: "exact", head: true }).in("tenant_id", tenantIds) : noRows,
    tenantIds.length ? supabase.from("soil_tests").select("id", { count: "exact", head: true }).in("tenant_id", tenantIds) : noRows,
  ])
  const farmsCount = farmCount.error ? null : farmCount.count
  const fieldsCount = fieldResult.error ? null : fieldResult.count
  const notifications = alerts.data ?? []
  const savedFields = (fieldResult.data ?? []) as Array<{ id: string; tenant_id: string; name: string; geometry: unknown; centroid_lat: number | null; centroid_lng: number | null }>
  const vegetation = await dashboardVegetation(scope, savedFields)
  const imageryUnavailable = Boolean(fieldResult.error || vegetation.incomplete)
  const mapped = savedFields.filter(field => savedFieldBoundary(field.geometry)).length
  const visitsCount = visits.error ? null : visits.count
  const samplesCount = samples.error ? null : samples.count
  const ar = lang === "ar"
  const availability = [
    {
      title: ar ? "حدود الحقول" : "Field boundaries",
      href: "/dashboard/fields#field-map",
      detail: fieldResult.error ? null : mapped
        ? ar ? `حقول لها حدود محفوظة ضمن القائمة الأخيرة: ${mapped} من ${savedFields.length}.` : `${mapped} of the ${savedFields.length} recently updated fields have a saved boundary.`
        : ar ? "لم تُسجّل حدود للحقول المعروضة." : "The fields shown have no saved boundaries yet.",
    },
    {
      title: ar ? "صور الحقول" : "Field imagery",
      href: "/dashboard/fields/observations?kind=optical",
      detail: vegetation.fields
        ? ar ? `حقول لها قراءة مؤرخة: ${vegetation.fields}. آخر تاريخ: ${vegetation.newest}. صور تطابق الحدود الحالية: ${vegetation.verified}؛ والباقي قراءات من سجل الحقل.` : `Dated readings for ${vegetation.fields} fields. Most recent: ${vegetation.newest}. Current-boundary images: ${vegetation.verified}. Other readings come from the field log.`
        : imageryUnavailable ? null : ar ? "لم نجد قراءة مؤرخة للحقول المعروضة. اختر حقلًا للبحث عن صورة." : "No dated readings were found for the fields shown. Choose a field to search for a scene.",
    },
    {
      title: ar ? "الزيارات الميدانية" : "Scouting visits",
      href: "/dashboard/crop-monitoring",
      detail: visitsCount == null ? null : visitsCount > 0
        ? ar ? "تتوفر ملاحظات زيارات مسجّلة. افتح السجل لمراجعة الحقل والتاريخ." : "Visit notes are available. Open the log to review their fields and dates."
        : ar ? "لم تُسجّل زيارة حتى الآن." : "No field visits have been recorded yet.",
    },
    {
      title: ar ? "تحاليل التربة" : "Soil tests",
      href: "/dashboard/soil-analysis",
      detail: samplesCount == null ? null : samplesCount > 0
        ? ar ? "تتوفر عينات مسجّلة. افتح السجل لمراجعة قيم المختبر وتواريخ أخذ العينات." : "Recorded samples are available. Open the log to review lab values and sampling dates."
        : ar ? "لم تُسجّل عينة تربة حتى الآن." : "No soil samples have been recorded yet.",
    },
  ]
  return (
    <div className="space-y-6">
      <div className="glass-card p-6 rounded-2xl shadow-3d">
        <h1 className="text-3xl sm:text-4xl font-bold text-foreground">
          {t.dash_title}
        </h1>
        {fieldsCount != null && fieldsCount > 0 && <div className="mt-4"><FieldMapLinks ar={ar} fieldId={fieldsCount === 1 ? savedFields[0]?.id : null} /></div>}
      </div>

      <div className="dashboard-metrics">
        <StatsCard title={t.stats_fields} value={fieldsCount ?? "—"} icon={<MapPin className="h-5 w-5" />}  />
        <StatsCard title={t.stats_farms} value={farmsCount ?? "—"} icon={<Sprout className="h-5 w-5" />}  />
        <StatsCard
          title={t.stats_productivity}
          value={vegetation.mean == null ? (imageryUnavailable ? "—" : ar ? "لا توجد قراءة" : "No reading") : vegetation.mean.toFixed(2)}
          icon={<TrendingUp className="h-5 w-5" />}
          trend={imageryUnavailable ? (ar ? "تعذّرت قراءة بعض السجلات" : "Some readings could not be loaded") : ar ? "آخر قراءة مؤرخة لكل حقل ضمن القائمة الأخيرة" : "Latest dated reading per field in the recent list"}
        />
        <StatsCard title={t.stats_visits} value={visitsCount ?? "—"} icon={<ClipboardList className="h-5 w-5" />} />
        <StatsCard title={t.stats_soil} value={samplesCount ?? "—"} icon={<Leaf className="h-5 w-5" />} />
      </div>

      {fieldsCount === 0 && farmsCount !== null && (
        <div className="rounded-xl border border-white/10 bg-background/40 p-5">
          {(!tenantIds.length || tenantIds.some(id => canWrite(scope, id))) ? (
            <>
              <p className="mb-3 text-sm text-muted-foreground">
                {farmsCount === 0 ? t.empty_hint : (lang === "ar" ? "مزرعتك جاهزة. أضف أول حقل وحدّد حدوده." : "Your farm is ready. Add your first field and mark its boundary.")}
              </p>
              <a href={farmsCount === 0 ? "/dashboard/farms/new?next=field" : "/dashboard/fields/new"} className="inline-flex min-h-11 items-center text-primary underline">
                {farmsCount === 0 ? t.manage_farms : t.add_field}
              </a>
            </>
          ) : <p className="text-sm text-muted-foreground">{lang === "ar" ? "لا توجد حقول مشتركة مع حسابك حتى الآن." : "No fields have been shared with your account yet."}</p>}
        </div>
      )}

      <Card className="glass-card border-primary/20 shadow-3d">
        <CardHeader><CardTitle>{ar ? "سجلات مساحة العمل" : "Your workspace records"}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {availability.map(item => <div key={item.href} className="rounded-xl border border-white/5 bg-card/30 p-4">
            <Link href={item.href} className="font-semibold text-primary underline underline-offset-4">{item.title}</Link>
            <p className="mt-1 text-sm text-muted-foreground">{item.detail ?? (ar ? "تعذّر تحميل هذا السجل. أعد المحاولة من صفحته." : "This record could not be loaded. Open its page to retry.")}</p>
          </div>)}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Weather Widget */}
        <WeatherWidget
          latitude={savedFields[0]?.centroid_lat ?? undefined}
          longitude={savedFields[0]?.centroid_lng ?? undefined}
          locationName={savedFields[0]?.name}
        />

        {/* Alerts */}
        <Card className="glass-card border-primary/20 shadow-3d hover:shadow-3d-lg transition-all duration-300">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              {lang === "ar" ? "التنبيهات والإشعارات" : "Alerts and notifications"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {notifications && notifications.length > 0 ? (
                notifications.map((notification) => (
                  <div key={notification.id} className="flex items-start gap-3 rounded-lg border p-3">
                    <div
                      className={`mt-0.5 h-2 w-2 rounded-full ${notification.severity === "critical"
                        ? "bg-destructive"
                        : notification.severity === "warning"
                          ? "bg-yellow-500"
                          : "bg-primary"
                        }`}
                    />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{notification.title}</p>
                      <p className="text-xs text-muted-foreground">{notification.message}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-sm text-muted-foreground py-4">{alerts.error ? (lang === "ar" ? "تعذّر تحميل الإشعارات" : "Notifications unavailable") : (lang === "ar" ? "لا توجد تنبيهات مسجلة" : "No alerts recorded")}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="glass-card border-primary/20 shadow-3d">
        <CardHeader>
          <CardTitle>{lang === "ar" ? "إجراءات سريعة" : "Quick actions"}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <QuickActionButton
              title={lang === "ar" ? "إضافة حقل" : "Add field"}
              href="/dashboard/fields/new"
              icon={<MapPin className="h-5 w-5" />}
            />
            <QuickActionButton
              title={lang === "ar" ? "تسجيل عينة تربة" : "Record a soil sample"}
              href="/dashboard/soil-analysis/new"
              icon={<Droplets className="h-5 w-5" />}
            />
            <QuickActionButton
              title={lang === "ar" ? "تسجيل عملية ري" : "Record irrigation"}
              href="/dashboard/irrigation/new"
              icon={<Sprout className="h-5 w-5" />}
            />
            <QuickActionButton
              title={lang === "ar" ? "إطلاق المساعد الذكي" : "Open AI assistant"}
              href="/dashboard/ai-assistant"
              icon={<Bot className="h-5 w-5" />}
            />
          </div>
        </CardContent>
      </Card>

      <Link className="site-nav-link" href="/knowledge-hub">{ar ? "مكتبة المزرعة" : "Farm guides"}</Link>

      {process.env.NEXT_PUBLIC_SHOW_DEMO_WORKGROUPS === "true" && (
        <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white/80">{lang === "ar" ? "قنوات العمل" : "Example workgroups"}</h3>
            <div className="grid gap-4 md:grid-cols-2">
              {demoWorkgroups.map((workgroup) => (
                <WorkgroupChannelCard key={workgroup.id} workgroup={workgroup} />
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white/80 mb-4">{lang === "ar" ? "المهام السريعة" : "Sample tasks"}</h3>
            <TaskPlannerCard />
          </div>
        </div>
      )}
    </div>
  )
}

function StatsCard({
  title,
  value,
  icon,
  trend,
  trendPositive,
}: {
  title: string
  value: string | number
  icon: ReactNode
  trend?: string
  trendPositive?: boolean
}) {
  return (
    <Card className="glass-card border-primary/10 hover:border-primary/30 transition-all duration-300 group">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground group-hover:text-primary/80 transition-colors">{title}</p>
            <p className="text-3xl font-bold mt-2 text-foreground">{value}</p>
            {trend && <p className={`text-xs mt-1 ${trendPositive ? "text-primary" : "text-muted-foreground"}`}>{trend}</p>}
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 group-hover:scale-110 transition-transform duration-300">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function QuickActionButton({
  title,
  href,
  icon,
}: {
  title: string
  href: string
  icon?: ReactNode
}) {
  return (
    <a
      href={href}
      className="flex items-center justify-center gap-3 rounded-xl border border-white/5 bg-card/50 p-5 text-center transition-all duration-200 hover:bg-primary/10 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 group"
    >
      {icon && <span className="text-primary group-hover:scale-110 transition-transform">{icon}</span>}
      <span className="text-sm font-medium text-foreground group-hover:text-primary">{title}</span>
    </a>
  )
}
