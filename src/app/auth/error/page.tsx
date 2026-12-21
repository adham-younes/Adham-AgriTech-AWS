"use client"

import { AccountLink, AccountPanel } from "../account-panel"
import { useAccountCopy } from "../account-copy"

export default function ErrorPage() {
  const copy = useAccountCopy()
  return (
    <AccountPanel title={copy.authError} description={copy.authErrorIntro}>
      <div className="grid justify-items-start gap-1">
        <AccountLink href="/auth/login">{copy.backLogin}</AccountLink>
        <AccountLink href="/auth/forgot-password">{copy.requestLink}</AccountLink>
        <AccountLink href="/auth/signup">{copy.join}</AccountLink>
      </div>
    </AccountPanel>
  )
}
