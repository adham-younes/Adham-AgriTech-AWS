"use client"
import Link from "next/link"
import {useCallback,type ReactNode} from "react"
import {useRouter} from "next/navigation"
import {Button} from "@/components/ui/button"
import {useTranslation} from "@/lib/i18n/use-language"
export function useArabic(){return useTranslation().language==="ar"}
export const numeric=(v:unknown)=>v===null||v===undefined||v===""?null:Number.isFinite(Number(v))?Number(v):null
export function hectares(v:unknown,ar:boolean){const n=numeric(v);return n===null?"—":n.toLocaleString(ar?"ar-EG":"en-US",{maximumFractionDigits:2})+(ar?" هكتار":" ha")}
export function PageTitle({eyebrow,title,description,action,href}:{eyebrow?:string;title:string;description?:string;action?:string;href?:string}){
 return <header className="flex flex-wrap items-end justify-between gap-4"><div>{eyebrow&&<p className="mb-2 text-xs font-medium text-muted-foreground">{eyebrow}</p>}<h1 className="text-3xl font-semibold tracking-tight">{title}</h1>{description&&<p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">{description}</p>}</div>{action&&href&&<Button asChild><Link href={href}>{action}</Link></Button>}</header>
}
export function StatusMessage({children,error=false}:{children:ReactNode;error?:boolean}){return <div role={error?"alert":"status"} className={"rounded-lg border px-4 py-3 text-sm leading-6 "+(error?"border-destructive/50 text-destructive":"border-border bg-muted/20 text-muted-foreground")}>{children}</div>}
export async function jsonRequest<T = Awaited<ReturnType<Response["json"]>>>(path:string,init?:RequestInit){const r=await fetch(path,{cache:"no-store",...init});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(typeof data.error==="string"?data.error:"REQUEST_FAILED");return data as T}
export const inputClass="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
export function humanError(error:unknown,ar:boolean){
 const code=error instanceof Error?error.message:"REQUEST_FAILED"
 const known:Record<string,[string,string]>={AUTH_REQUIRED:["سجّل الدخول أولًا.","Sign in first."],WORKSPACE_READ_ONLY:["مساحة العمل للقراءة فقط.","This workspace is read-only."],CONFIRMED_WORKSPACE_REQUIRED:["أكد بريدك الإلكتروني قبل إنشاء مساحة العمل.","Verify your email before creating a workspace."],SELECT_WORKSPACE:["اختر مساحة العمل.","Select a workspace."],INVALID_POLYGON:["الحدود غير صالحة. ارسم مضلعًا مغلقًا دون تقاطعات.","Draw a closed, non-intersecting polygon."],FIELD_SAVE_FAILED:["تعذر حفظ الحقل. راجع الحدود وحاول مرة أخرى.","The field could not be saved. Check its boundary and retry."],FARM_NOT_FOUND:["المزرعة غير متاحة لهذا الحساب.","This farm is unavailable to your account."],FIELD_NOT_FOUND:["الحقل غير متاح لهذا الحساب.","This field is unavailable to your account."],COORDINATE_PAIR_REQUIRED:["أدخل خط العرض والطول معًا.","Enter both latitude and longitude."]}
 return known[code]?.[ar?0:1]??(ar?"تعذّر تحميل البيانات. حاول مرة أخرى.":"Could not load the data. Please try again.")
}

export function initialField(fields: {id:string;hasGeometry:boolean}[], requested:string|null) {
  if (requested) return fields.find(field => field.id === requested)?.id ?? ""
  return fields.find(field => field.hasGeometry)?.id ?? fields[0]?.id ?? ""
}


export function useFieldAddress() {
  const router = useRouter()
  return useCallback((id:string) => {
    if (!id) return
    const url = new URL(window.location.href)
    if (url.searchParams.get("field_id") === id) return
    url.searchParams.set("field_id",id)
    router.replace(url.pathname + url.search, {scroll:false})
  },[router])
}
