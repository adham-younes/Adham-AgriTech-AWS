import { readFileSync } from "node:fs"
import {createHash} from "node:crypto"
const env = process.env
const project = "https://utuhqykvoqurmqzpovuu.supabase.co"
const timeout = () => AbortSignal.timeout(20000)
async function required(label, operation) {
  try {
    if (!await operation()) throw new Error("unexpected response")
    console.log("Service check " + label + " OK")
  } catch {
    console.error("Service check " + label + " FAILED")
    process.exitCode = 1
  }
}
async function request(url, init = {}) {
  return fetch(url, { ...init, signal: timeout(), redirect: "error" })
}
await Promise.all([
  required("Supabase Auth", async () => {
    if (env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") !== project) return false
    const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
    if (!key.startsWith("sb_publishable_")) {
      const claims = JSON.parse(Buffer.from(key.split(".")[1] || "", "base64url").toString())
      if (claims.role !== "anon" || claims.ref !== "utuhqykvoqurmqzpovuu") return false
    }
    const res = await request(project + "/auth/v1/settings", {headers: {apikey:key}})
    return res.ok && typeof (await res.json()).external === "object"
  }),
  required("Supabase observation storage", async () => {
    if (env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") !== project) return false
    const key = env.SUPABASE_SERVICE_ROLE_KEY || ""
    const headers = {apikey:key}
    if (key.startsWith("eyJ")) headers.Authorization = "Bearer " + key
    const res = await request(project + "/rest/v1/mvp_observations?select=id&limit=0", {headers})
    return res.ok && (await res.json()).length === 0
  }),
  required("Groq chat", async () => {
    const model = env.GROQ_MODEL || env.GROQ_CHAT_MODEL || "openai/gpt-oss-120b"
    const tryModel = async name => {
      const res = await request("https://api.groq.com/openai/v1/chat/completions", {method:"POST",headers:{Authorization:"Bearer " + (env.GROQ_API_KEY || ""), "Content-Type":"application/json"},body:JSON.stringify({model:name,messages:[{role:"user",content:"Reply with OK."}],max_completion_tokens:256})})
      const data = await res.json().catch(() => ({}))
      const knownCodes = ["invalid_api_key","model_decommissioned","model_not_found","rate_limit_exceeded","insufficient_quota","organization_restricted","billing_required","model_permission_blocked_org","permission_denied","invalid_request_error","access_forbidden","authentication_error","invalid_value"]
      const flag = data.error?.code || data.error?.type
      console.log("Service check Groq " + (name===model ? "configured" : "default") + " HTTP " + res.status + " " + (knownCodes.includes(flag) ? flag : (res.ok ? "accepted" : "provider response")))
      return res.ok && !!data.choices?.[0]?.message?.content?.trim()
    }
    const success = await tryModel(model)
    if (!success && model !== "openai/gpt-oss-120b") await tryModel("openai/gpt-oss-120b")
    if (!success) return false
    const {createGroq} = await import("@ai-sdk/groq")
    const {generateText} = await import("ai")
    const check = await generateText({model:createGroq({apiKey:env.GROQ_API_KEY})(model), prompt:"Reply with OK.", maxOutputTokens:256, temperature:.2, maxRetries:0, abortSignal:timeout()})
    return !!check.text?.trim()
  }),
  required("Groq image understanding", async () => {
    const {createGroq} = await import("@ai-sdk/groq")
    const {generateText} = await import("ai")
    const model = env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b"
    const response = await generateText({
      model:createGroq({apiKey:env.GROQ_API_KEY})(model),
      messages:[{role:"user",content:[{type:"text",text:"What color fills this square? Reply with its English color name only."},
        {type:"image",image:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAIAAABt+uBvAAAA00lEQVR4nO3SMREAMAwDsbT8kRRlGeQJSKu3P595w+JuIwIlDwoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGgIFAQKAgUBAoCBYGCQEGg2X0NawFqVy809wAAAABJRU5ErkJggg=="}]}],
      maxOutputTokens:250, abortSignal:AbortSignal.timeout(25000)
    })
    return /green/i.test(response.text)
  }),
  required("OpenWeather current and forecast", async () => {
    console.log("Service check OpenWeather historical credential " + (createHash("sha256").update((env.OPENWEATHER_API_KEY || "").trim()).digest("hex") === "dcac96d70c2c6f9660418ece9dcd489a4dd11bea14091c47695793dd4c484655" ? "MATCHES public source" : "different"))
    const query = new URLSearchParams({lat:"0",lon:"0",appid:env.OPENWEATHER_API_KEY || "",units:"metric"})
    const [current, forecast] = await Promise.all(["weather","forecast"].map(kind => request("https://api.openweathermap.org/data/2.5/" + kind + "?" + query)))
    return current.ok && forecast.ok && Number.isFinite((await current.json()).main?.temp) && (await forecast.json()).list?.length > 0
  }),
  required("Geoapify project basemap", async () => {
    const origin = "https://adham-agritech.com"
    const key = env.NEXT_PUBLIC_AGRITECH_GEOAPIFY_MAP_KEY
    if (!key) return false
    const res = await request("https://maps.geoapify.com/v1/tile/osm-bright-grey/0/0/0.png?apiKey=" + encodeURIComponent(key), {
      headers: { Origin: origin, Referer: origin + "/" }
    })
    if (!res.ok || !res.headers.get("content-type")?.startsWith("image/png")) return false
    const data = Buffer.from(await res.arrayBuffer())
    return data.readUInt32BE(0) === 0x89504e47
  }),
  required("Copernicus authenticated catalogue", async () => {
    if (!env.AGRITECH_CDSE_CLIENT_ID || !env.AGRITECH_CDSE_CLIENT_SECRET) return false
    const token = await request("https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token", {
      method: "POST", body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.AGRITECH_CDSE_CLIENT_ID, client_secret: env.AGRITECH_CDSE_CLIENT_SECRET })
    })
    if (!token.ok) return false
    const { access_token } = await token.json()
    if (!access_token) return false
    const reference = JSON.parse(readFileSync(new URL("./public/mvp-evidence/reference-observation.json", import.meta.url), "utf8"))
    const date = reference.properties.layers[0].date.slice(0, 10)
    const result = await request("https://sh.dataspace.copernicus.eu/catalog/v1/search", {
      method: "POST", headers: { Authorization: "Bearer " + access_token, "Content-Type": "application/json", Accept: "application/geo+json" },
      body: JSON.stringify({ collections: ["sentinel-2-l2a"], intersects: reference.geometry, datetime: date + "T00:00:00Z/" + date + "T23:59:59Z", limit: 1 })
    })
    return result.ok && (await result.json()).features?.some(item => item.collection === "sentinel-2-l2a" && typeof item.id === "string")
  })
])
