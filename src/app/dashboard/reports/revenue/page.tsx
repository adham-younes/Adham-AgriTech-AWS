import { resolveTenantScope } from "@/lib/supabase/tenant-scope"
import { WorkspaceInvoices } from "./workspace-invoices"

export default async function RevenueDashboardPage() {
  try {
    const { supabase, tenantIds } = await resolveTenantScope()
    if (!tenantIds.length) return <WorkspaceInvoices invoices={[]} />
    const { data, error } = await supabase.from("invoices")
      .select("id,amount,currency,status,issued_at,due_at,paid_at")
      .in("tenant_id", tenantIds)
      .order("issued_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(50)
    return <WorkspaceInvoices invoices={error ? null : data} />
  } catch { return <WorkspaceInvoices invoices={null} /> }
}
