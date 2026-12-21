"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { AccountLink, AccountPanel } from "../account-panel"
import { useAccountCopy } from "../account-copy"

export default function LogoutPage() {
  const copy = useAccountCopy()
  const router = useRouter()
  const [status, setStatus] = useState<"pending" | "done" | "error">("pending")
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>
    async function signOut() {
      setStatus("pending")
      try {
        const { error } = await createClient().auth.signOut()
        if (error) throw error
        if (!active) return
        setStatus("done")
        timer = setTimeout(() => router.replace("/"), 1000)
      } catch {
        if (active) setStatus("error")
      }
    }
    void signOut()
    return () => { active = false; clearTimeout(timer) }
  }, [attempt, router])

  const title = status === "pending" ? copy.signingOut : status === "done" ? copy.signedOut : copy.logoutFailure
  return (
    <AccountPanel title={title}>
      <p role={status === "error" ? "alert" : "status"}>{status === "error" ? copy.logoutRetry : copy.logoutWait}</p>
      {status === "error" && <Button onClick={() => setAttempt(attempt + 1)}>{copy.retry}</Button>}
      <div className="flex flex-wrap gap-4"><AccountLink href="/">{copy.home}</AccountLink>{status === "error" && <AccountLink href="/dashboard">{copy.dashboard}</AccountLink>}</div>
    </AccountPanel>
  )
}
