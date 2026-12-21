"use client"

import dynamic from "next/dynamic"

export const SatelliteImageryCard = dynamic(
  () => import("@/components/dashboard/satellite-imagery-card").then((m) => m.SatelliteImageryCard),
  {
    ssr: false,
    loading: () => (
      <div className="h-[500px] w-full rounded-xl border border-white/10 bg-muted/40 flex items-center justify-center text-sm text-muted-foreground">
        Loading satellite map…
      </div>
    ),
  },
)
