import { notFound } from 'next/navigation';
import { resolveTenantScope, ScopeError } from '@/lib/supabase/tenant-scope';
import { canWrite, checkedId, fieldFor } from '@/lib/supabase/mvp-data';
import { validateFieldPolygon } from '@/lib/geospatial/field-polygon';
import { EditBoundary } from './edit-boundary';

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const scope = await resolveTenantScope(),
      field = await fieldFor(scope, checkedId(id));
    let polygon = null;
    if (field.geometry) {
      try {
        polygon = validateFieldPolygon(field.geometry).polygon;
      } catch {}
    }
    return (
      <EditBoundary
        key={field.id}
        field={{ id: field.id, name: field.name, polygon }}
        writable={canWrite(scope, field.tenant_id)}
      />
    );
  } catch (e) {
    if (e instanceof ScopeError && [400, 404].includes(e.status)) notFound();
    throw e;
  }
}
