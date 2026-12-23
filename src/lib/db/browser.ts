"use client"

import type { AdapterResult, QueryAST } from "./ast"
import {
  createDbClient,
  type AuthSession,
  type AuthUser,
  type DbAuthClient,
  type DbClient,
  type DbErrorLike,
  type DbResult,
  type DbRpcResult,
} from "./query"

type AuthListener = (event: string, session: AuthSession | null) => void | Promise<void>

const listeners = new Set<AuthListener>()
let broadcast: BroadcastChannel | null = null

function ensureBroadcast() {
  if (typeof window === "undefined" || broadcast) return broadcast
  try {
    broadcast = new BroadcastChannel("agritech-auth")
    broadcast.addEventListener("message", (event) => {
      const type = (event.data as { type?: string } | null)?.type
      if (type === "SIGNED_OUT") void emitAuthChange("SIGNED_OUT", null, false)
      else if (type === "SIGNED_IN" || type === "USER_UPDATED") {
        void getBrowserSession().then((session) => emitAuthChange(type, session, false))
      }
    })
  } catch {
    broadcast = null
  }
  return broadcast
}

function broadcastEvent(type: string) {
  try {
    ensureBroadcast()?.postMessage({ type })
  } catch {
    // BroadcastChannel can be unavailable in restricted browser contexts.
  }
}

async function emitAuthChange(event: string, session: AuthSession | null, notifyOtherTabs = true) {
  for (const listener of [...listeners]) {
    try {
      await listener(event, session)
    } catch (error) {
      console.warn("[auth] listener failed", error)
    }
  }
  if (notifyOtherTabs) broadcastEvent(event)
}

async function parseJson(response: Response): Promise<Record<string, any>> {
  try {
    const body = await response.json()
    return body && typeof body === "object" ? body : {}
  } catch {
    return {}
  }
}

function authError(status: number, code?: string, message?: string): DbErrorLike {
  return {
    code: code ?? (status === 401 ? "invalid_credentials" : "auth_error"),
    message: message ?? (status === 429 ? "Too many attempts" : "Authentication request failed"),
    status,
  }
}

export async function getBrowserSession(): Promise<AuthSession | null> {
  try {
    const response = await fetch("/api/auth/session", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    })
    if (!response.ok) return null
    const body = await parseJson(response)
    return (body.session as AuthSession | null) ?? null
  } catch {
    return null
  }
}

const browserAuth: DbAuthClient = {
  async getUser() {
    const session = await getBrowserSession()
    return { data: { user: session?.user ?? null }, error: null }
  },
  async getSession() {
    const session = await getBrowserSession()
    return { data: { session }, error: null }
  },
  async signInWithPassword({ email, password }) {
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      const body = await parseJson(response)
      if (!response.ok) {
        return {
          data: { user: null, session: null },
          error: authError(response.status, body.code, body.error),
        }
      }
      const session = body.session as AuthSession
      await emitAuthChange("SIGNED_IN", session)
      return { data: { user: session.user, session }, error: null }
    } catch {
      return {
        data: { user: null, session: null },
        error: authError(503, "auth_unavailable", "Authentication service is unavailable"),
      }
    }
  },
  async signUp({ email, password, options }) {
    try {
      const data = options?.data ?? {}
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          fullName: data.full_name ?? data.fullName ?? null,
          phone: data.phone ?? null,
          role: data.occupation ?? data.role ?? "farmer",
        }),
      })
      const body = await parseJson(response)
      if (!response.ok || body.success !== true) {
        return {
          data: { user: null, session: null },
          error: authError(response.status, body.code ?? body.error, body.error),
        }
      }
      const session = (body.session as AuthSession | null) ?? null
      if (session) await emitAuthChange("SIGNED_IN", session)
      return { data: { user: session?.user ?? (body.user as AuthUser | null), session }, error: null }
    } catch {
      return {
        data: { user: null, session: null },
        error: authError(503, "auth_unavailable", "Authentication service is unavailable"),
      }
    }
  },
  async signOut() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      })
      if (!response.ok) return { error: authError(response.status, "signout_failed", "Could not sign out") }
      await emitAuthChange("SIGNED_OUT", null)
      return { error: null }
    } catch {
      return { error: authError(503, "signout_failed", "Could not sign out") }
    }
  },
  async updateUser(attributes) {
    try {
      const response = await fetch("/api/auth/update", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attributes),
      })
      const body = await parseJson(response)
      if (!response.ok) {
        return { data: { user: null }, error: authError(response.status, body.code, body.error) }
      }
      const session = (body.session as AuthSession | null) ?? null
      await emitAuthChange("USER_UPDATED", session)
      return { data: { user: session?.user ?? (body.user as AuthUser | null) }, error: null }
    } catch {
      return { data: { user: null }, error: authError(503, "update_failed", "Could not update account") }
    }
  },
  async resetPasswordForEmail(email, options) {
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, redirectTo: options?.redirectTo }),
      })
      const body = await parseJson(response)
      if (!response.ok) {
        return { data: null, error: authError(response.status, body.code, body.error) }
      }
      return { data: body, error: null }
    } catch {
      return { data: null, error: authError(503, "recovery_failed", "Could not request password reset") }
    }
  },
  onAuthStateChange(callback) {
    listeners.add(callback)
    let active = true
    void getBrowserSession().then((session) => {
      if (active) void Promise.resolve(callback("INITIAL_SESSION", session)).catch(() => undefined)
    })
    return {
      data: {
        subscription: {
          unsubscribe() {
            active = false
            listeners.delete(callback)
          },
        },
      },
    }
  },
  async exchangeCodeForSession() {
    return { data: null, error: authError(400, "unsupported", "Email link sign-in is not configured") }
  },
  async verifyOtp() {
    return { data: null, error: authError(400, "unsupported", "Email link verification is not configured") }
  },
}

async function executeBrowserQuery(ast: QueryAST): Promise<AdapterResult> {
  try {
    const response = await fetch("/api/db/query", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ast }),
    })
    const body = (await parseJson(response)) as Partial<AdapterResult>
    if (!response.ok) {
      const error =
        body.error ??
        ({
          code: response.status === 401 ? "AUTH_REQUIRED" : "HTTP_ERROR",
          message: response.status === 401 ? "Authentication required" : "Request failed",
        } as DbErrorLike)
      return { data: null, error, status: response.status }
    }
    return {
      data: body.data ?? null,
      error: body.error ?? null,
      count: body.count ?? null,
      status: body.status ?? 200,
      statusText: body.statusText,
    }
  } catch {
    return {
      data: null,
      error: { code: "NETWORK_ERROR", message: "Could not reach the application server" },
      status: 503,
    }
  }
}

async function executeBrowserRpc(
  fn: string,
  args: Record<string, unknown>,
  cardinality: "single" | "maybeSingle" | null | undefined
): Promise<DbRpcResult> {
  try {
    const response = await fetch("/api/db/rpc", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fn, args, cardinality: cardinality ?? null }),
    })
    const body = (await parseJson(response)) as Partial<DbResult>
    if (!response.ok) {
      return {
        data: null,
        error:
          body.error ??
          ({ code: response.status === 401 ? "AUTH_REQUIRED" : "HTTP_ERROR", message: "Request failed" } as DbErrorLike),
        status: response.status,
      }
    }
    return {
      data: (body.data ?? null) as never,
      error: body.error ?? null,
      status: body.status ?? 200,
      statusText: body.statusText,
    }
  } catch {
    return {
      data: null,
      error: { code: "NETWORK_ERROR", message: "Could not reach the application server" },
      status: 503,
    }
  }
}

export function createBrowserDbClient(): DbClient {
  return createDbClient(executeBrowserQuery, executeBrowserRpc, browserAuth)
}
