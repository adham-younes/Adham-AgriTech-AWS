import "server-only"

import { getServerAuthSession } from "@/lib/auth/session"
import { createDbClient, type DbAuthClient, type DbClient, type DbErrorLike } from "./query"
import { runQuery, runRpc, type ExecMode } from "./executor"

function unavailable(method: string): DbErrorLike {
  return { code: "unsupported", message: `${method} is not available in the server adapter`, status: 400 }
}

export async function createServerDbClient(): Promise<DbClient> {
  const session = await getServerAuthSession()
  const userId = session?.user.id ?? null
  const context = { mode: "server" as ExecMode, userId }
  const auth: DbAuthClient = {
    async getUser() {
      return { data: { user: session?.user ?? null }, error: null }
    },
    async getSession() {
      return { data: { session }, error: null }
    },
    async signInWithPassword() {
      return { data: { user: null, session: null }, error: unavailable("signInWithPassword") }
    },
    async signUp() {
      return { data: { user: null, session: null }, error: unavailable("signUp") }
    },
    async signOut() {
      return { error: unavailable("signOut") }
    },
    async updateUser() {
      return { data: { user: null }, error: unavailable("updateUser") }
    },
    async resetPasswordForEmail() {
      return { data: null, error: unavailable("resetPasswordForEmail") }
    },
    onAuthStateChange() {
      return { data: { subscription: { unsubscribe() {} } } }
    },
    async exchangeCodeForSession() {
      return { data: null, error: unavailable("exchangeCodeForSession") }
    },
    async verifyOtp() {
      return { data: null, error: unavailable("verifyOtp") }
    },
  }
  return createDbClient(
    (ast) => runQuery(ast, context),
    (fn, args, cardinality) => runRpc(fn, args, cardinality, context),
    auth
  )
}

export function createServiceDbClient(): DbClient {
  const context = { mode: "service" as ExecMode }
  const auth: DbAuthClient = {
    async getUser() {
      return { data: { user: null }, error: null }
    },
    async getSession() {
      return { data: { session: null }, error: null }
    },
    async signInWithPassword() {
      return { data: { user: null, session: null }, error: unavailable("signInWithPassword") }
    },
    async signUp() {
      return { data: { user: null, session: null }, error: unavailable("signUp") }
    },
    async signOut() {
      return { error: unavailable("signOut") }
    },
    async updateUser() {
      return { data: { user: null }, error: unavailable("updateUser") }
    },
    async resetPasswordForEmail() {
      return { data: null, error: unavailable("resetPasswordForEmail") }
    },
    onAuthStateChange() {
      return { data: { subscription: { unsubscribe() {} } } }
    },
    async exchangeCodeForSession() {
      return { data: null, error: unavailable("exchangeCodeForSession") }
    },
    async verifyOtp() {
      return { data: null, error: unavailable("verifyOtp") }
    },
  }
  return createDbClient(
    (ast) => runQuery(ast, context),
    (fn, args, cardinality) => runRpc(fn, args, cardinality, context),
    auth
  )
}
