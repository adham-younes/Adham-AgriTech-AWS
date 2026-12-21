import { Suspense } from "react"
import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"
import { canWrite, checkedId, farmFor, fieldFor } from "@/lib/supabase/mvp-data"
import { farmLocation, fieldPresentation } from "@/lib/supabase/farm-presentations"
import FieldDetails from "./field-details"
import { FieldReview } from "./field-review"
import { readFieldReview } from "./field-review-data"

export default async function Page({ params }: { params: Promise<{id: string}> }) {
  try {
    const [{ id }, scope] = await Promise.all([params, resolveTenantScope()])
    const field = await fieldFor(scope, checkedId(id))
    const review = readFieldReview(scope, field)
    const farm = await farmFor(scope, field.farm_id)
    const writable = canWrite(scope, field.tenant_id)
    return <FieldDetails key={field.id} canEdit={writable} field={{...fieldPresentation(field), farms: farmLocation(farm)}}>
      <Suspense fallback={null}>
        <FieldReview fieldId={field.id} review={review} canWrite={writable} />
      </Suspense>
    </FieldDetails>
  } catch (error) {
    return <FieldDetails field={null} unavailable={!(error instanceof ScopeError && [400,404].includes(error.status))} />
  }
}
