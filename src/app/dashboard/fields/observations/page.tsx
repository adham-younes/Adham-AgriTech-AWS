"use client"

import dynamic from "next/dynamic"
import { useSearchParams } from "next/navigation"
import { observationTools } from "@/lib/domain/field-tools"
import OpticalWorkbench from "@/components/field-observations/optical-workbench"
import { EnvironmentWorkbench } from "@/components/field-observations/environment-workbench"
import History from "@/components/field-observations/history"
import EvidenceReview from "@/components/field-observations/evidence-review"

const SeasonalComparison = dynamic(() => import("@/components/field-observations/seasonal-comparison"))

export default function FieldObservationsPage() {
  const query = useSearchParams()
  const fieldId = query?.get("field_id") ?? null
  const observationId = query?.get("observation_id") ?? null
  const selected = observationTools.find(panel => panel.key === query?.get("kind"))?.key ?? "optical"
  if (selected === "review") return <EvidenceReview key={fieldId} fieldId={fieldId}/>
  return <div className="space-y-5">
    {selected === "optical" ? <OpticalWorkbench key={fieldId} /> :
      selected === "comparison" ? <SeasonalComparison key={fieldId} fieldId={fieldId}/> :
      selected === "history" ? <History key={String(fieldId) + (observationId ?? "")} fieldId={fieldId} observationId={observationId}/> :
      <EnvironmentWorkbench key={selected + (fieldId ?? "")} kind={selected} />}
  </div>
}
