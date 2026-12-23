import "server-only"
import { createServiceDbClient } from "@/lib/db/server-client"

export function createServiceSupabaseClient() {
  return createServiceDbClient()
}
