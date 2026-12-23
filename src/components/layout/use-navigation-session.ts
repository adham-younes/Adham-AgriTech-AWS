"use client"

import { useEffect, useState } from "react"

export function useNavigationSession() {
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    let active = true
    let channel: BroadcastChannel | undefined

    async function sync() {
      if (!active) return
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" })
        if (!response.ok) {
          if (active) setSignedIn(false)
          return
        }
        const payload = (await response.json()) as { user?: unknown; session?: unknown }
        if (active) setSignedIn(Boolean(payload.user || payload.session))
      } catch {
        // Keep the last known state when the network is briefly unavailable.
      }
    }

    function onStorage() {
      void sync()
    }
    function onVisible() {
      if (document.visibilityState === "visible") void sync()
    }

    void sync()
    window.addEventListener("focus", onStorage)
    window.addEventListener("storage", onStorage)
    document.addEventListener("visibilitychange", onVisible)
    try {
      channel = new BroadcastChannel("agritech-auth")
      channel.addEventListener("message", onStorage)
    } catch {
      // Focus and visibility events still synchronize the label in restricted contexts.
    }
    return () => {
      active = false
      channel?.close()
      window.removeEventListener("focus", onStorage)
      window.removeEventListener("storage", onStorage)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [])
  return signedIn
}
