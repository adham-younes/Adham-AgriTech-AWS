"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Plus, MapPin, Loader2 } from "lucide-react"
import Link from "next/link"
import { useTranslation } from "@/lib/i18n/use-language"

export default function FarmsPage() {
  const { language: lang } = useTranslation()
  const [farms, setFarms] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const [loadError, setLoadError] = useState(false)


  useEffect(() => {
    fetchFarms()
  }, [])

  // Refresh farms data when page becomes visible (after redirect from creation)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchFarms()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  async function fetchFarms() {
    setLoading(true)
    setLoadError(false)
    try {
      const response = await fetch("/api/farms", { cache: "no-store" })
      if (!response.ok) throw new Error("Farm lookup failed")
      setFarms((await response.json()).farms)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  const t = {
    ar: {
      title: "المزارع",
      addFarm: "إضافة مزرعة جديدة",
      noFarms: "لا توجد مزارع",
      noFarmsDesc: "ابدأ بإضافة مزرعتك الأولى",
      area: "المساحة",
      location: "الموقع",
      fields: "حقل",
    },
    en: {
      title: "Farms",
      addFarm: "Add New Farm",
      noFarms: "No Farms",
      noFarmsDesc: "Start by adding your first farm",
      area: "Area",
      location: "Location",
      fields: "fields",
    },
  }

  if (loadError) return <p role="alert">{lang === "ar" ? "تعذر تحميل المزارع." : "Could not load farms."} <Button variant="link" onClick={fetchFarms}>{lang === "ar" ? "إعادة المحاولة" : "Retry"}</Button></p>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            {t[lang].title}
          </h1>
        </div>
        <div className="flex items-center gap-2">

          <Button asChild className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 shadow-glow hover:shadow-glow-lg transition-all">
            <Link href="/dashboard/farms/new">
              <Plus className="h-4 w-4" />
              {t[lang].addFarm}
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : farms.length === 0 ? (
        <p className="text-muted-foreground">{lang === "ar" ? "أضف مزرعتك، ثم ارسم حدود الحقول التابعة لها." : "Add your first farm, then draw its fields."}</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {farms.map((farm) => {
            const displayArea = farm.total_area_ha == null ? "—" : Number(farm.total_area_ha).toFixed(2)

            return (
              <Link key={farm.id} href={`/dashboard/farms/${farm.id}`}>
                <Card className="glass-card p-6 border-white/10 hover:border-primary/50 hover:shadow-glow transition-all cursor-pointer group">
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-xl font-bold text-white mb-2 group-hover:text-primary transition-colors">
                        {farm.name}
                      </h3>
                      <p className="text-sm text-gray-400 line-clamp-2">{farm.description}</p>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="flex items-center gap-1 text-gray-400">
                        <MapPin className="h-4 w-4" />
                        <span>{farm.location}</span>
                      </div>
                    </div>
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between text-sm">
                      <span className="text-gray-400">{t[lang].area}</span>
                      <span className="font-bold text-primary">
                        {displayArea} {lang === "ar" ? "هكتار" : "ha"}
                      </span>
                    </div>
                    {farm.fields && farm.fields.length > 0 && (
                      <div className="pt-2 border-t border-white/10 flex items-center justify-between text-sm">
                        <span className="text-gray-400">{t[lang].fields}</span>
                        <span className="font-semibold text-primary">
                          {farm.fields.length}
                        </span>
                      </div>
                    )}
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
