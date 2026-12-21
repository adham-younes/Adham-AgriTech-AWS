export class RequestInputError extends Error {
  constructor(public readonly code:string,public readonly status:number){super(code)}
}

// Reject cross-origin browser mutations; clients without browser metadata still require route authentication.
export function assertSameOrigin(request:Request) {
  const origin=request.headers.get("origin")
  const site=request.headers.get("sec-fetch-site")
  const url=new URL(request.url)
  // Next can reconstruct the request URL using its internal listener hostname.
  // Use the incoming HTTP Host (a forbidden browser-controlled header) when present.
  // Never use X-Forwarded-Host, which is not necessarily sanitized by every proxy.
  let expected=url.origin
  const host=request.headers.get("host")
  if(host && /^[a-z0-9.:[\]-]+$/i.test(host)) {
    const forwarded=request.headers.get("x-forwarded-proto")
    const protocol=forwarded==="https"||forwarded==="http"?forwarded+":":url.protocol
    try{expected=new URL(protocol+"//"+host).origin}catch{/* retain parsed URL origin */}
  }
  if((origin!==null && origin!==expected) ||
     site==="cross-site" || (origin===null && site==="same-site")) {
    throw new RequestInputError("ORIGIN_NOT_ALLOWED",403)
  }
}

export async function readJsonObject(request:Request,maxBytes:number):Promise<Record<string,unknown>> {
  assertSameOrigin(request)
  const media=request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()
  if(media!=="application/json")throw new RequestInputError("JSON_REQUIRED",415)
  const length=request.headers.get("content-length")
  if(length!==null && (!/^\d+$/.test(length)||Number(length)>maxBytes))
    throw new RequestInputError("REQUEST_TOO_LARGE",413)
  if(!request.body)throw new RequestInputError("INVALID_JSON",400)
  const reader=request.body.getReader(), decoder=new TextDecoder("utf-8",{fatal:true})
  let bytes=0,raw=""
  try {
    while(true) {
      const {done,value}=await reader.read()
      if(done)break
      bytes+=value.byteLength
      if(bytes>maxBytes) {
        await reader.cancel().catch(()=>{})
        throw new RequestInputError("REQUEST_TOO_LARGE",413)
      }
      raw+=decoder.decode(value,{stream:true})
    }
    raw+=decoder.decode()
    const value:unknown=JSON.parse(raw)
    if(!value||typeof value!=="object"||Array.isArray(value))
      throw new RequestInputError("INVALID_JSON",400)
    return value as Record<string,unknown>
  } catch(e) {
    if(e instanceof RequestInputError)throw e
    await reader.cancel().catch(()=>{})
    throw new RequestInputError("INVALID_JSON",400)
  } finally {reader.releaseLock()}
}
