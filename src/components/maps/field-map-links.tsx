import Link from "next/link"
import { Map, Layers } from "lucide-react"
import { withFieldId } from "@/lib/domain/field-tools"

export function FieldMapLinks({ ar, fieldId = null }: { ar: boolean; fieldId?: string | null }) {
  const actions = [
    { icon: Map, title: ar ? "صورة حقلي بالأقمار الصناعية" : "My field imagery", href: "/dashboard/fields/map" },
    { icon: Layers, title: ar ? "خريطة المؤشرات الملوّنة" : "Field index map", href: "/dashboard/fields/map?layer=index" },
  ]
  return <nav aria-label={ar ? "خرائط الحقل" : "Field maps"} className="grid gap-3 sm:grid-cols-2">
    {actions.map(({ icon: Icon, title, href }) => <Link key={href} href={withFieldId(href, fieldId)} prefetch={false}
      className="flex min-h-14 items-center gap-3 rounded-xl border border-primary/35 bg-card px-4 py-3 font-semibold hover:border-primary">
      <Icon className="size-5 text-primary" aria-hidden="true" />{title}
    </Link>)}
  </nav>
}
