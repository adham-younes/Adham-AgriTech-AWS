"use client"

import { useState, type FormEvent } from "react"
import { createClient } from "@/lib/supabase/client"
import { AccountField, AccountLink, AccountNotice, AccountPanel, AccountSubmit } from "../account-panel"
import { accountError, useAccountCopy, type AccountMessage } from "../account-copy"

export default function ForgotPasswordPage() {
  const copy = useAccountCopy()
  const [error, setError] = useState<AccountMessage | null>(null)
  const [sent, setSent] = useState(false)
  const [pending, setPending] = useState(false)

  async function requestReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = String(new FormData(event.currentTarget).get("email")).trim()
    setError(null)
    setSent(false)
    setPending(true)
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + "/auth/callback?next=reset",
      })
      if (error) throw error
      setSent(true)
    } catch (err) {
      setError(accountError(err, "recoveryFailed"))
    } finally {
      setPending(false)
    }
  }

  return (
    <AccountPanel title={copy.recovery} description={copy.recoveryIntro}>
      <form method="post" onSubmit={requestReset} className="space-y-4" aria-busy={pending}>
        <AccountField id="email" type="email" label={copy.email} autoComplete="email" placeholder="farmer@example.com" maxLength={254} dir="ltr" required />
        {error && <AccountNotice error>{copy[error]}</AccountNotice>}
        {sent && <AccountNotice>{copy.recoverySent}</AccountNotice>}
        <AccountSubmit disabled={pending}>{pending ? copy.sending : copy.sendLink}</AccountSubmit>
      </form>
      <AccountLink href="/auth/login">{copy.backLogin}</AccountLink>
    </AccountPanel>
  )
}
