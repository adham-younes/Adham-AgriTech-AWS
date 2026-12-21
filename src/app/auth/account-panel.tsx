import type { ComponentProps, ReactNode } from "react"
import Link from "next/link"
import { Sprout } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function AccountPanel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <main id="main-content" tabIndex={-1} aria-labelledby="account-title" className="flex min-h-[calc(100svh-4rem)] items-center justify-center bg-gradient-to-br from-black via-black to-primary/5 px-4 py-8 sm:py-14">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center justify-center gap-2 text-sm font-semibold text-white/85" dir="ltr">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/15 text-primary"><Sprout aria-hidden="true" className="h-5 w-5" /></span>
          Adham AgriTech
        </div>
        <div className="glass-card rounded-2xl border border-white/15 p-5 shadow-3d sm:p-8">
          <h1 id="account-title" className="text-2xl font-bold leading-tight text-white sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 text-sm leading-relaxed text-white/75">{description}</p>}
          <div className="mt-6 space-y-5">{children}</div>
        </div>
      </div>
    </main>
  )
}

export function AccountField({ label, hint, id, ...props }: ComponentProps<typeof Input> & { id: string; label: string; hint?: string }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className="text-sm font-medium text-white/90">{label}</Label>
      <Input spellCheck={props.type === "email" ? false : undefined} autoCapitalize={props.type === "email" ? "none" : undefined} {...props} id={id} name={id} aria-describedby={[hint && id + "-hint", props["aria-describedby"]].filter(Boolean).join(" ") || undefined} className="h-11 border-white/20 bg-white/5 text-base text-white transition-colors focus-visible:border-primary" />
      {hint && <span id={id + "-hint"} className="text-xs text-white/65">{hint}</span>}
    </div>
  )
}

export function AccountNotice({ children, error = false, id }: { children: ReactNode; error?: boolean; id?: string }) {
  return <p id={id} role={error ? "alert" : "status"} className={error ? "rounded-lg border border-red-400/40 bg-red-950/40 p-3 text-sm text-red-200" : "rounded-lg border border-emerald-400/30 bg-emerald-950/40 p-3 text-sm text-emerald-100"}>{children}</p>
}

export function AccountSubmit({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
  return <Button type="submit" disabled={disabled} className="h-11 w-full font-semibold">{children}</Button>
}

export function AccountLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center font-medium text-primary underline decoration-primary/45 underline-offset-4 hover:decoration-current">{children}</Link>
}
