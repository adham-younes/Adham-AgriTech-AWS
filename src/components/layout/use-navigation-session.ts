"use client"

import { useEffect, useState } from "react"

const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const authKey = projectUrl ? `sb-${new URL(projectUrl).hostname.split(".")[0]}-auth-token` : null

export function useNavigationSession() {
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    if (!authKey || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return
    const cookieName = authKey
    let active = true
    let loading = false
    let unsubscribe: (() => void) | undefined

    async function subscribeIfSignedIn() {
      if (!active || loading || unsubscribe) return
      // A cookie is only a reason to load the SDK. Auth events determine the label.
      const hasCookie = document.cookie.split(";").some(part => {
        const name = part.trimStart().split("=", 1)[0]
        return name === cookieName || name.startsWith(cookieName + ".")
      })
      if (!hasCookie) return
      loading = true
      try {
        const { createClient } = await import("@/lib/supabase/client")
        if (!active) return
        const { data: { subscription } } = createClient().auth.onAuthStateChange((_event, session) => {
          if (active) setSignedIn(Boolean(session?.user))
        })
        unsubscribe = () => subscription.unsubscribe()
      } finally {
        loading = false
      }
    }

    function sync() {
      if (document.visibilityState === "visible") void subscribeIfSignedIn().catch(() => {})
    }
    sync()
    window.addEventListener("focus", sync)
    document.addEventListener("visibilitychange", sync)
    // Supabase broadcasts sign-in/out across tabs using the project's storage key.
    let channel: BroadcastChannel | undefined
    try { channel = new BroadcastChannel(cookieName) } catch {
      // Focus and visibility events still synchronize the label in restricted contexts.
    }
    channel?.addEventListener("message", sync)
    return () => {
      active = false
      unsubscribe?.()
      channel?.close()
      window.removeEventListener("focus", sync)
      document.removeEventListener("visibilitychange", sync)
    }
  }, [])
  return signedIn
}
