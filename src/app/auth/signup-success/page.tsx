"use client"

import { Mail } from "lucide-react"
import { AccountLink, AccountPanel } from "../account-panel"
import { useAccountCopy } from "../account-copy"

export default function SignUpSuccessPage() {
  const copy = useAccountCopy()
  return (
    <AccountPanel title={copy.confirmTitle} description={copy.confirmIntro}>
      <div className="flex items-start gap-3 rounded-lg border border-primary/25 bg-primary/5 p-4 text-sm leading-relaxed text-white/80">
        <Mail aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
        <p>{copy.confirmTip}</p>
      </div>
      <AccountLink href="/auth/login">{copy.backLogin}</AccountLink>
    </AccountPanel>
  )
}
