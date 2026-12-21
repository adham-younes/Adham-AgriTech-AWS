"use client"
import Link from "next/link"
import { useEffect, useState } from "react"
import { Camera, Sprout } from "lucide-react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { PageTitle, StatusMessage, useArabic } from "@/components/field-observations/shared"

export default function Diagnostics() {
  const ar = useArabic()
  const [image,setImage] = useState<File|null>(null)
  const [available,setAvailable] = useState<boolean|null>(null)
  const [busy,setBusy] = useState(false)
  const [result,setResult] = useState("")
  const [error,setError] = useState("")
  useEffect(()=>{
    const controller=new AbortController()
    fetch("/api/ai-assistant/providers",{cache:"no-store",signal:controller.signal}).then(r=>r.json()).then(d=>setAvailable(d.imageAnalysis===true))
      .catch(()=>{if(!controller.signal.aborted)setAvailable(false)})
    return ()=>controller.abort()
  },[])
  async function inspect() {
    if(!image||!available||busy)return
    setBusy(true);setError("");setResult("")
    try {
      const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(image)})
      const response=await fetch("/api/ai-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        language:ar?"ar":"en",messages:[{role:"user",content:ar?"صِف الأعراض المرئية على النبات واذكر ما يلزم للتحقق منها في الحقل.":"Describe the visible plant symptoms and what to check in the field."}],
        images:[{data,type:image.type}],
      })})
      if(!response.ok)throw Error()
      const payload=await response.json()
      if(!payload.reply)throw Error()
      setResult(payload.reply)
    } catch {setError("unavailable")} finally {setBusy(false)}
  }
  return <div className="space-y-5"><PageTitle title={ar?"فحص النبات والتربة":"Plant and soil inspection"} description={ar?"وثّق الأعراض التي تراها في الحقل واربطها بصورة أو نتيجة معملية.":"Document what you see in the field with a photograph or a laboratory result."}/>
    <div className="grid gap-5 lg:grid-cols-2"><Card><CardHeader><CardTitle className="flex items-center gap-2"><Camera className="text-primary"/>{ar?"فحص صورة نبات":"Inspect a plant photo"}</CardTitle></CardHeader><CardContent className="space-y-4">
      {available===false?<StatusMessage>{ar?"تحليل الصور غير متاح حاليًا. يمكنك حفظ الأعراض في سجل متابعة المحصول.":"Image analysis is currently unavailable. You can record symptoms in the crop monitoring log."}</StatusMessage>:
        <><label className="block text-sm" htmlFor="plant-photo">{ar?"صورة واضحة للأعراض، حتى ٢٫٨ ميجابايت":"A clear photograph of the symptoms, up to 2.8 MB"}</label>
        <input id="plant-photo" type="file" accept="image/png,image/jpeg,image/webp" disabled={!available||busy} className="block w-full text-sm file:me-2 file:rounded-md file:border file:bg-muted file:p-2" onChange={event=>{
          const f=event.target.files?.[0];setResult("");setError("");setImage(null)
          if(f&&(!["image/png","image/jpeg","image/webp"].includes(f.type)||f.size>2_800_000)){setError("file");return}setImage(f??null)
        }}/>
        <Button disabled={!available||!image||busy} onClick={inspect}>{busy?(ar?"جارٍ الفحص…":"Inspecting…"):(ar?"فحص الصورة":"Inspect photo")}</Button></>}
      {error&&<StatusMessage error>{error==="file"?(ar?"اختر صورة PNG أو JPEG أو WebP ضمن الحجم المحدد.":"Select a PNG, JPEG or WebP image within the size limit."):(ar?"تعذر فحص الصورة.":"The image could not be inspected.")}</StatusMessage>}
      {result&&<p className="whitespace-pre-wrap text-sm leading-7">{result}</p>}
      <Link className="block text-sm text-primary underline" href="/dashboard/crop-monitoring/new">{ar?"تسجيل ملاحظة ميدانية":"Record a field observation"}</Link>
    </CardContent></Card><Card><CardHeader><CardTitle className="flex items-center gap-2"><Sprout className="text-primary"/>{ar?"فحص التربة":"Soil inspection"}</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-sm leading-7 text-muted-foreground">{ar?"سجّل نتيجة العينة مع تاريخ التحليل. ولتقدير خصائص الطبقة السطحية، اعرض تقدير التربة للحقل.":"Save a soil sample result with its analysis date, or view regional estimates of surface soil properties for your field."}</p>
      <div className="flex flex-wrap gap-2"><Button asChild size="sm"><Link href="/dashboard/soil-analysis/new">{ar?"تسجيل نتيجة العينة":"Record a lab result"}</Link></Button><Button asChild size="sm" variant="outline"><Link href="/dashboard/fields/observations?kind=soil">{ar?"تقديرات التربة":"Regional soil estimates"}</Link></Button></div>
    </CardContent></Card></div></div>
}
