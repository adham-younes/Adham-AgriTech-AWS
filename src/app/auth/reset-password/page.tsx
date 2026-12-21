"use client"

import { useEffect, useState, type FormEvent } from "react"
import { createClient } from "@/lib/supabase/client"
import { AccountField, AccountLink, AccountNotice, AccountPanel, AccountSubmit } from "../account-panel"
import { accountError, useAccountCopy, type AccountMessage } from "../account-copy"

export default function ResetPasswordPage() {
  const copy = useAccountCopy()
  const [session, setSession] = useState<"checking" | "ready" | "missing">("checking")
  const [error, setError] = useState<AccountMessage | null>(null)
  const [changed, setChanged] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let active = true
    async function checkSession() {
      try {
        const { data, error } = await createClient().auth.getUser()
        if (active) setSession(!error && data.user ? "ready" : "missing")
      } catch {
        if (active) setSession("missing")
      }
    }
    void checkSession()
    return () => { active = false }
  }, [])

  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const password = String(fields.get("password"))
    if (password !== fields.get("confirmPassword")) {
      const confirmation = event.currentTarget.elements.namedItem("confirmPassword")
      if (confirmation instanceof HTMLInputElement) confirmation.focus()
      setError("mismatch")
      return
    }
    setError(null)
    setPending(true)
    try {
      const { error } = await createClient().auth.updateUser({ password })
      if (error) throw error
      setChanged(true)
    } catch (err) {
      setError(accountError(err, "resetFailed"))
    } finally {
      setPending(false)
    }
  }

  return (
    <AccountPanel title={copy.reset} description={session === "ready" && !changed ? copy.resetIntro : undefined}>
      {session === "checking" && <p role="status">{copy.checkingLink}</p>}
      {session === "missing" && <><AccountNotice error>{copy.invalidLink}</AccountNotice><AccountLink href="/auth/forgot-password">{copy.requestLink}</AccountLink></>}
      {changed && <><AccountNotice>{copy.resetComplete}</AccountNotice><AccountLink href="/dashboard">{copy.dashboard}</AccountLink></>}
      {session === "ready" && !changed && (
        <form method="post" onSubmit={reset} className="space-y-4" aria-busy={pending}>
          <AccountField id="password" label={copy.newPassword} type="password" autoComplete="new-password" dir="ltr" minLength={8} maxLength={128} hint={copy.passwordHint} required />
          <AccountField id="confirmPassword" aria-invalid={error === "mismatch" || undefined}
            aria-describedby={error === "mismatch" ? "password-mismatch" : undefined}
            onChange={() => { if (error === "mismatch") setError(null) }} label={copy.confirmNew} type="password" autoComplete="new-password" dir="ltr" minLength={8} maxLength={128} required />
          {error && <AccountNotice error id={error === "mismatch" ? "password-mismatch" : undefined}>{copy[error]}</AccountNotice>}
          <AccountSubmit disabled={pending}>{pending ? copy.saving : copy.save}</AccountSubmit>
        </form>
      )}
    </AccountPanel>
  )
}
