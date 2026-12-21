import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { FieldMapLinks } from "@/components/maps/field-map-links"
import { fieldWorkTools, observationHref, observationTools, withFieldId } from "@/lib/domain/field-tools"

export function FieldServiceDirectory({ language, fieldId = null }: { language: "ar" | "en"; fieldId?: string | null }) {
  const ar = language === "ar"
  const observation = (key: typeof observationTools[number]["key"]) => {
    const tool = observationTools.find(tool => tool.key === key)!
    return { label: tool[language], href: observationHref(key, fieldId) }
  }
  const [water, visit, report] = fieldWorkTools.map(tool => ({ label: tool[language], href: withFieldId(tool.href, fieldId) }))
  const groups = [
    { title: ar ? "صور الحقل وقراءاته" : "Imagery and readings", links: [
      observation("review"), observation("comparison"), observation("history"), observation("optical"), observation("radar"),
    ] },
    { title: ar ? "الماء والتربة" : "Water and soil", links: [observation("weather"), water, observation("soil")] },
    { title: ar ? "الزيارات والتقارير" : "Visits and reports", links: [
      visit, { label: ar ? "سجل الزيارات" : "Visit log", href: withFieldId("/dashboard/crop-monitoring", fieldId) }, report,
      { label: ar ? "اسأل المساعد الزراعي" : "Ask the farm assistant", href: withFieldId("/dashboard/ai-assistant", fieldId) },
    ] },
  ]
  return <>
    <FieldMapLinks ar={ar} fieldId={fieldId} />
    <div className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map(group => <section key={group.title}>
        <h2 className="mb-1 text-lg font-semibold">{group.title}</h2>
        <ul>{group.links.map(link => <li key={link.href}>
          <Link href={link.href} prefetch={false} className="service-link">
            {link.label}<ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
          </Link>
        </li>)}</ul>
      </section>)}
    </div>
  </>
}
