import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { readJsonObject, RequestInputError } from "@/lib/http/request-policy"

export const dynamic = "force-dynamic"
const table = "mvp_private_assistant_history"
const columns = "id,message,response,created_at"

function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } })
}

async function getAccount() {
  const client = await createClient()
  const { data: { user }, error } = await client.auth.getUser()
  if (error || !user || user.is_anonymous) return null
  return { client, id: user.id }
}

export async function GET() {
  try {
    const account = await getAccount()
    if (!account) return json({ error: "AUTH_REQUIRED" }, 401)
    const { data, error } = await account.client.from(table).select(columns)
      .eq("user_id", account.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50)
    if (error) return json({ error: "HISTORY_UNAVAILABLE" }, 503)
    return json({ history: data })
  } catch {
    return json({ error: "HISTORY_UNAVAILABLE" }, 503)
  }
}

function boundedText(value: unknown, maximum: number) {
  if (typeof value !== "string" || value.length > maximum * 2) return null
  const text = value.trim()
  return text && !text.includes("\u0000") && Array.from(text).length <= maximum ? text : null
}

export async function POST(request: Request) {
  try {
    const account = await getAccount()
    if (!account) return json({ error: "AUTH_REQUIRED" }, 401)
    const body = await readJsonObject(request, 200000)
    const message = boundedText(body.message, 16000)
    const response = boundedText(body.response, 32000)
    if (!message || !response || (body.language !== "ar" && body.language !== "en")) {
      return json({ error: "INVALID_HISTORY_ENTRY" }, 422)
    }
    const { data, error } = await account.client.from(table)
      .insert({ message, response, language: body.language }).select(columns).single()
    if (error) return json({ error: "HISTORY_UNAVAILABLE" }, 503)
    return json({ entry: data }, 201)
  } catch (error) {
    if (error instanceof RequestInputError) return json({ error: error.code }, error.status)
    return json({ error: "HISTORY_UNAVAILABLE" }, 503)
  }
}
