import { POST as answer } from "../ai-assistant/route"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// Older clients post the same conversation envelope to this address.
export async function POST(request:Request) {
  return answer(request)
}
