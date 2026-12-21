"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { useTranslation } from "@/lib/i18n/use-language"
import { formatDateTimeLocale } from "@/lib/utils/date"

type Invoice = {
  id: string
  amount: number | string | null
  currency: string | null
  status: string | null
  issued_at: string | null
  due_at: string | null
  paid_at: string | null
}

const labels: Record<string, [string, string]> = {
  draft: ["مسودة", "Draft"], open: ["مفتوحة", "Open"], pending: ["قيد الانتظار", "Pending"],
  issued: ["صادرة", "Issued"], paid: ["مدفوعة", "Paid"], overdue: ["متأخرة", "Overdue"],
  cancelled: ["ملغاة", "Cancelled"], void: ["ملغاة", "Void"], unpaid: ["غير مدفوعة", "Unpaid"],
}

export function WorkspaceInvoices({ invoices }: { invoices: Invoice[] | null }) {
  const { language } = useTranslation()
  const ar = language === "ar"
  const locale = ar ? "ar-EG" : "en"
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const date = (value: string) => formatDateTimeLocale(value, locale, { dateStyle: "medium" }, value)
  function amount(invoice: Invoice) {
    if (invoice.amount === null || !Number.isFinite(Number(invoice.amount))) return "—"
    const currency = invoice.currency?.trim().toUpperCase()
    const value = Number(invoice.amount)
    if (currency && /^[A-Z]{3}$/.test(currency)) return new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "code" }).format(value)
    return [new Intl.NumberFormat(locale).format(value), currency].filter(Boolean).join(" ")
  }
  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{ar ? "فواتير مساحة العمل" : "Workspace invoices"}</h1>
        <p className="text-muted-foreground">{ar ? "راجع آخر 50 فاتورة مسجّلة لخدمات مساحة العمل. يتطلب حساب إيرادات المحاصيل سجل مبيعات مستقلًا." : "Review the latest 50 invoices for workspace services. Crop revenue requires separate sales records."}</p>
      </header>
      {invoices === null ? (
        <Card className="space-y-3 p-5"><p role="status">{ar ? "تعذّر جلب الفواتير." : "Invoices could not be loaded."}</p><button disabled={pending} className="text-primary underline" onClick={() => startTransition(() => router.refresh())}>{ar ? "إعادة المحاولة" : "Try again"}</button></Card>
      ) : invoices.length === 0 ? <Card className="p-5">{ar ? "لا توجد فواتير مسجّلة لمساحات عملك." : "No invoices have been recorded for your workspaces."}</Card> : invoices.map(invoice => (
        <Card key={invoice.id} className="space-y-2 p-5">
          <h2 className="font-semibold"><bdi>{amount(invoice)}</bdi></h2>
          {invoice.status && <p>{labels[invoice.status]?.[ar ? 0 : 1] ?? invoice.status}</p>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 text-sm text-muted-foreground">
            {invoice.issued_at && <><dt>{ar ? "تاريخ الإصدار" : "Issued"}</dt><dd>{date(invoice.issued_at)}</dd></>}
            {invoice.due_at && <><dt>{ar ? "الاستحقاق" : "Due"}</dt><dd>{date(invoice.due_at)}</dd></>}
            {invoice.paid_at && <><dt>{ar ? "تاريخ السداد" : "Paid on"}</dt><dd>{date(invoice.paid_at)}</dd></>}
          </dl>
        </Card>
      ))}
    </div>
  )
}
