"use client"

import { useState, type FormEvent } from "react"
import { createClient } from "@/lib/supabase/client"
import { AccountField, AccountLink, AccountNotice, AccountPanel, AccountSubmit } from "../account-panel"
import { accountError, useAccountCopy, type AccountMessage } from "../account-copy"

export default function LoginPage() {
  const copy = useAccountCopy()
  const [error, setError] = useState<AccountMessage | null>(null)
  const [pending, setPending] = useState(false)

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    try {
      const { data, error } = await createClient().auth.signInWithPassword({
        email: String(fields.get("email")).trim(), password: String(fields.get("password")),
      })
      if (error) throw error
      if (!data.session) throw new Error("Missing session")
      const target = new URLSearchParams(window.location.search).get("next")
      const next = target && /^\/dashboard(?:[/?#]|$)/.test(target) ? new URL(target, window.location.origin) : null
      window.location.replace(next?.origin === window.location.origin && (next.pathname === "/dashboard" || next.pathname.startsWith("/dashboard/"))
        ? next.pathname + next.search : "/dashboard")
    } catch (err) {
      setError(accountError(err, "loginFailed"))
      setPending(false)
    }
  }

  return (
    <AccountPanel title={copy.login} description={copy.loginIntro}>
      <form method="post" onSubmit={signIn} className="space-y-4" aria-busy={pending}>
        <AccountField id="email" type="email" label={copy.email} autoComplete="username" placeholder="farmer@example.com" dir="ltr" required />
        <AccountField id="password" type="password" label={copy.password} autoComplete="current-password" dir="ltr" required />
        <AccountLink href="/auth/forgot-password">{copy.forgot}</AccountLink>
        {error && <AccountNotice error>{copy[error]}</AccountNotice>}
        <AccountSubmit disabled={pending}>{pending ? copy.signingIn : copy.login}</AccountSubmit>
      </form>
      <p className="text-center text-sm text-white/75">{copy.noAccount} <AccountLink href="/auth/signup">{copy.join}</AccountLink></p>
    </AccountPanel>
  )
}
