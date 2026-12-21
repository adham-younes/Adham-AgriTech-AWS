"use client"

import { usePageField } from "@/components/dashboard/field-navigation"
import Link from "next/link"
import { useEffect, useState } from "react"
import { Activity, Satellite } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { PageTitle, StatusMessage, inputClass, jsonRequest, humanError, useArabic } from "@/components/field-observations/shared"
import type { Evidence } from "@/lib/ai/observation-evidence"

type Field = { id:string; name:string }
type Reading = { at:string; type:string; value:number|null; unit:string|null; quality:string|null }
type Insights = { field:Field; evidence:Evidence[]; readings:Reading[]; sensorStatus:string }

export default function AgronomyInsightsPage() {
  const ar = useArabic()
  const [fields,setFields] = useState<Field[]|null>(null)
  const [selected,setSelected] = useState("")
  const [insights,setInsights] = useState<Insights|null>(null)
  const [error,setError] = useState<Error|null>(null)
  useEffect(() => {
    const controller = new AbortController()
    jsonRequest<{fields:Field[]}>("/api/spectral/fields",{signal:controller.signal}).then(({fields}) => {
      setFields(fields)
      const requested = new URLSearchParams(location.search).get("field_id")
      setSelected(requested ? fields.find(field => field.id === requested)?.id ?? "" : fields[0]?.id ?? "")
      if(requested && !fields.some(field => field.id === requested)) setError(new Error("FIELD_NOT_FOUND"))
    }).catch(error => { if(!controller.signal.aborted) {setFields([]);setError(error)} })
    return () => controller.abort()
  },[])
  useEffect(() => {
    if (!selected) return
    const controller = new AbortController()
    jsonRequest<Insights>("/api/fields/insights?"+new URLSearchParams({field_id:selected}),{signal:controller.signal})
      .then(data => {if(!controller.signal.aborted && data.field.id === selected) setInsights(data)})
      .catch(error => {if(!controller.signal.aborted) setError(error)})
    return () => controller.abort()
  },[selected])
  usePageField(fields ? selected : undefined)
  const link = (kind:string) => "/dashboard/fields/observations?"+new URLSearchParams({kind,field_id:selected})
  const date = (value:string) => new Date(value).toLocaleString(ar?"ar-EG":"en-GB",{dateStyle:"medium",timeStyle:"short"})
  return <div className="space-y-6">
    <PageTitle title={ar?"التحليلات الزراعية":"Agronomy insights"}/>
    <Card className="space-y-2 p-5"><label htmlFor="insight-field" className="text-sm font-medium">{ar?"الحقل":"Field"}</label>
      <select id="insight-field" value={selected} disabled={!fields?.length} className={inputClass} onChange={event=>{setInsights(null);setError(null);setSelected(event.target.value)}}>
        {!selected&&<option value="">{ar?"اختر حقلًا":"Select a field"}</option>}
        {fields?.map(field=><option key={field.id} value={field.id}>{field.name}</option>)}
      </select>
    </Card>
    {error&&<StatusMessage error>{humanError(error,ar)}</StatusMessage>}
    {!error&&(!fields || (selected&&!insights))&&<StatusMessage>{ar?"جارٍ تحميل السجلات…":"Loading records…"}</StatusMessage>}
    {fields?.length===0&&!error&&<StatusMessage>{ar?"أضف حقلًا لعرض تحليلاته.":"Add a field to view its observations."} <Link className="text-primary underline" href="/dashboard/fields/new">{ar?"إضافة حقل":"Add field"}</Link></StatusMessage>}
    {insights&&<div className="grid gap-5 lg:grid-cols-2">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Satellite className="text-primary"/>{ar?"الرصد الفضائي":"Satellite observations"}</CardTitle></CardHeader><CardContent className="space-y-4">
        {!insights.evidence.length&&<p className="text-sm text-muted-foreground">{ar?"لم يُحفظ قياس موثّق لحدود الحقل الحالية.":"No verified observation has been saved for the current boundary."}</p>}
        {insights.evidence.map(item=><div key={item.sceneId} className="space-y-1 rounded-lg border p-3">
          <p className="text-sm font-medium">{item.kind==="optical" ? (ar ? "صورة بصرية" : "Optical image") : (ar ? "رصد راداري" : "Radar observation")} · {date(item.capturedAt)}</p>
          {Object.entries(item.values).map(([key,value])=>{
            const metric=typeof value==="number"?value:typeof value==="object"&&value!==null&&"mean" in value?value.mean:null
            return typeof metric==="number"&&Number.isFinite(metric)&&<span className="me-3 inline-block text-sm" key={key} dir="ltr">{key} {metric.toFixed(3)}</span>
          })}
        </div>)}
        <div className="flex flex-wrap gap-2"><Button asChild size="sm"><Link href={link("optical")}>{ar?"رصد جديد":"New observation"}</Link></Button><Button asChild size="sm" variant="outline"><Link href={link("review")}>{ar?"حالة الحقل":"Field condition"}</Link></Button></div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Activity className="text-primary"/>{ar?"قراءات أجهزة الحقل":"Field sensor readings"}</CardTitle></CardHeader><CardContent className="space-y-3">
        {insights.sensorStatus==="unavailable"?<StatusMessage error>{ar?"تعذّر تحميل قراءات الأجهزة.":"Device readings could not be loaded."}</StatusMessage>:!insights.readings.length?<p className="text-sm text-muted-foreground">{ar?"لا توجد قراءات مسجلة من أجهزة هذا الحقل.":"No readings have been recorded by this field’s devices."}</p>:
          insights.readings.map((reading,i)=><div key={i} className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm"><span>{reading.type}</span><span dir="ltr">{reading.value??"—"} {reading.unit}</span><span className="text-muted-foreground">{date(reading.at)} {reading.quality}</span></div>)}
      </CardContent></Card>
    </div>}
  </div>
}
