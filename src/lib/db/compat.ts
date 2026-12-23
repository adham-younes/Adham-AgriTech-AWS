import type { AuthUser, DbClient } from "./query"

/** Backwards-compatible type names used by the application modules. */
export type SupabaseClient = DbClient
export type User = AuthUser
