import type { ComponentProps, ReactNode } from "react"
import Link from "next/link"
import { Sprout } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function AccountPanel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <main id="main-content" tabIndex={-1} aria-labelledby="account-title" className="flex min-h-[calc(100svh-4rem)] items-center justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2 text-sm font-bold uppercase tracking-tight text-white" dir="ltr">
          <Sprout aria-hidden="true" className="h-5 w-5 text-primary" />
          <span>Adham <span className="text-primary">AgriTech</span></span>
        </div>
        <div className="rounded-3xl border border-white/10 bg-card p-6 sm:p-8">
          <h1 id="account-title" className="text-2xl font-bold leading-tight text-white sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 text-sm leading-relaxed text-white/60">{description}</p>}
          <div className="mt-7 space-y-5">{children}</div>
        </div>
      </div>
    </main>
  )
}

export function AccountField({ label, hint, id, ...props }: ComponentProps<typeof Input> & { id: string; label: string; hint?: string }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className="text-sm font-medium text-white/90">{label}</Label>
      <Input spellCheck={props.type === "email" ? false : undefined} autoCapitalize={props.type === "email" ? "none" : undefined} {...props} id={id} name={id} aria-describedby={[hint && id + "-hint", props["aria-describedby"]].filter(Boolean).join(" ") || undefined} className="h-11 rounded-xl border-white/15 bg-white/[0.04] text-base text-white transition-colors placeholder:text-white/30 focus-visible:border-primary" />
      {hint && <span id={id + "-hint"} className="text-xs text-white/65">{hint}</span>}
    </div>
  )
}

export function AccountNotice({ children, error = false, id }: { children: ReactNode; error?: boolean; id?: string }) {
  return <p id={id} role={error ? "alert" : "status"} className={error ? "rounded-xl border border-red-400/30 bg-red-950/30 p-3 text-sm text-red-200" : "rounded-xl border border-emerald-400/25 bg-emerald-950/25 p-3 text-sm text-emerald-100"}>{children}</p>
}

export function AccountSubmit({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
  return <Button type="submit" disabled={disabled} className="h-11 w-full rounded-full font-semibold">{children}</Button>
}

export function AccountLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center font-medium text-primary underline decoration-primary/45 underline-offset-4 hover:decoration-current">{children}</Link>
}
