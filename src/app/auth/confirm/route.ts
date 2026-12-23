import { completionRedirect } from "../completion-redirect"

export const dynamic = "force-dynamic"

export async function GET() {
  return completionRedirect("/auth/error?error=confirmation_failed")
}
