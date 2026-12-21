import { NextResponse } from "next/server"
import { z } from "zod"
import {readJsonObject,RequestInputError} from "@/lib/http/request-policy"
import { createClient } from "@/lib/supabase/server"

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(32).optional(),
  role: z.enum(["farmer", "engineer", "manager"]).optional(),
})

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await readJsonObject(request,8192))
    if (!parsed.success) return NextResponse.json({ error: "INVALID_SIGNUP" }, { status: 422 })
    const { email, password, fullName, phone, role } = parsed.data
    const requestUrl = new URL(request.url)
    const origin = process.env.NODE_ENV !== "production" &&
      ["localhost", "127.0.0.1"].includes(requestUrl.hostname)
      ? requestUrl.origin : "https://adham-agritech.com"
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: origin + "/auth/callback",
        data: { full_name: fullName || null, phone: phone || null, occupation: role || "farmer" },
      },
    })
    if (error) {
      const status = error.status === 429 ? 429 : 400
      const code = status === 429 ? "TRY_LATER" : error.code === "weak_password" ? "WEAK_PASSWORD" : "SIGNUP_FAILED"
      return NextResponse.json({ error: code }, { status })
    }
    return NextResponse.json({ success: true, requiresConfirmation: !data.session })
  } catch (e) {
    if(e instanceof RequestInputError)return NextResponse.json({error:e.code},{status:e.status,headers:{"cache-control":"no-store"}})
    return NextResponse.json({ error: "SIGNUP_UNAVAILABLE" }, { status: 503 })
  }
}
