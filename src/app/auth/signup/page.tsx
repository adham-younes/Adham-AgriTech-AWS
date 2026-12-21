"use client"

import { useState, type FormEvent } from "react"
import { Label } from "@/components/ui/label"
import { AccountField, AccountLink, AccountNotice, AccountPanel, AccountSubmit } from "../account-panel"
import { useAccountCopy, type AccountMessage } from "../account-copy"

export default function SignUpPage() {
  const copy = useAccountCopy()
  const [error, setError] = useState<AccountMessage | null>(null)
  const [pending, setPending] = useState(false)

  async function signUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    if (fields.get("password") !== fields.get("confirmPassword")) {
      const confirmation = event.currentTarget.elements.namedItem("confirmPassword")
      if (confirmation instanceof HTMLInputElement) confirmation.focus()
      setError("mismatch")
      return
    }
    setError(null)
    setPending(true)
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fields.get("fullName"), email: fields.get("email"), phone: fields.get("phone"),
          role: fields.get("role"), password: fields.get("password"),
        }),
      })
      const result = await response.json()
      if (!response.ok || result.success !== true) {
        setPending(false)
        setError(response.status === 429 ? "rateLimited" : result.error === "WEAK_PASSWORD" ? "weakPassword" : "signupFailed")
        return
      }
      window.location.replace(result.requiresConfirmation ? "/auth/signup-success" : "/dashboard")
    } catch {
      setError("signupFailed")
      setPending(false)
    }
  }

  return (
    <AccountPanel title={copy.join} description={copy.signupIntro}>
      <form method="post" onSubmit={signUp} className="space-y-4" aria-busy={pending}>
        <AccountField id="fullName" label={copy.fullName} type="text" autoComplete="name" placeholder={copy.nameExample} maxLength={120} required />
        <AccountField id="email" label={copy.email} type="email" autoComplete="email" placeholder="farmer@example.com" dir="ltr" maxLength={254} required />
        <AccountField id="phone" label={copy.phone} type="tel" autoComplete="tel" dir="ltr" maxLength={32} />
        <div className="grid gap-2">
          <Label htmlFor="role" className="text-sm font-medium text-white/90">{copy.role}</Label>
          <select id="role" name="role" defaultValue="farmer" className="h-11 w-full rounded-md border border-white/20 bg-neutral-950 px-3 text-base text-white focus-visible:outline-primary">
            <option value="farmer">{copy.farmer}</option>
            <option value="engineer">{copy.engineer}</option>
            <option value="manager">{copy.manager}</option>
          </select>
        </div>
        <AccountField id="password" label={copy.password} type="password" autoComplete="new-password" dir="ltr" minLength={8} maxLength={128} hint={copy.passwordHint} required />
        <AccountField id="confirmPassword" aria-invalid={error === "mismatch" || undefined}
            aria-describedby={error === "mismatch" ? "password-mismatch" : undefined}
            onChange={() => { if (error === "mismatch") setError(null) }} label={copy.confirmPassword} type="password" autoComplete="new-password" dir="ltr" minLength={8} maxLength={128} required />
        {error && <AccountNotice error id={error === "mismatch" ? "password-mismatch" : undefined}>{copy[error]}</AccountNotice>}
        <AccountSubmit disabled={pending}>{pending ? copy.creating : copy.join}</AccountSubmit>
      </form>
      <p className="text-center text-sm text-white/75">{copy.hasAccount} <AccountLink href="/auth/login">{copy.login}</AccountLink></p>
    </AccountPanel>
  )
}
