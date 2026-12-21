"use client"

import * as React from "react"
import * as Primitive from "@radix-ui/react-tabs"
import { useLanguage } from "@/lib/i18n/use-language"
import { cn } from "@/lib/utils"

export function Tabs({ className, ...props }: React.ComponentProps<typeof Primitive.Root>) {
  const { direction } = useLanguage()
  return <Primitive.Root dir={direction} className={cn("min-w-0 space-y-3", className)} {...props} />
}

export function TabsList({ className, ...props }: React.ComponentProps<typeof Primitive.List>) {
  return <Primitive.List className={cn("flex max-w-full flex-wrap gap-1 rounded-lg border border-border bg-muted/50 p-1", className)} {...props} />
}

export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Trigger className={cn(
    "min-w-0 rounded-md px-2 py-2 text-sm font-medium text-muted-foreground touch-manipulation hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-[state=active]:bg-card data-[state=active]:text-primary pointer-coarse:min-h-11",
    className,
  )} {...props} />
}

export function TabsContent({ className, ...props }: React.ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Content className={cn("min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-ring", className)} {...props} />
}

export default Tabs
