'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Polygon } from 'geojson';
import { BoundaryImport } from '@/components/maps/boundary-import';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { validateFieldPolygon } from '@/lib/geospatial/field-polygon';
import { useTranslation } from '@/lib/i18n/use-language';

const MapEditor = dynamic(
  () =>
    import('@/components/maps/field-boundary-editor').then(
      m => m.FieldBoundaryEditor
    ),
  { ssr: false }
);
export function EditBoundary({
  field,
  writable,
}: {
  field: { id: string; name: string; polygon: Polygon | null };
  writable: boolean;
}) {
  const { language } = useTranslation(),
    ar = language === 'ar',
    l = (a: string, b: string) => (ar ? a : b),
    router = useRouter();
  const [polygon, setPolygon] = useState<Polygon | null>(field.polygon);
  const [area, setArea] = useState<number | null>(() =>
    field.polygon ? validateFieldPolygon(field.polygon).areaM2 : null
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const changed = JSON.stringify(polygon) !== JSON.stringify(field.polygon);
  const back = '/dashboard/fields/' + field.id;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!polygon || !writable || !changed || busy) return;
    setError('');
    try {
      validateFieldPolygon(polygon);
    } catch {
      setError(
        l(
          'راجع حدود المضلع وأغلق جميع حلقاته.',
          'Check the boundary and close each polygon ring.'
        )
      );
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/fields/' + field.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ geometry: polygon }),
      });
      if (!response.ok) throw Error('SAVE_FAILED');
      router.replace(back);
      router.refresh();
    } catch {
      setError(
        l(
          'تعذّر حفظ الحدود. تأكد من صلاحية التعديل وحاول مجدداً.',
          'Could not save the boundary. Check your editing access and retry.'
        )
      );
      setBusy(false);
    }
  }
  return (
    <section className='space-y-5'>
      <header>
        <Link className='text-sm text-primary underline' href={back}>
          {field.name}
        </Link>
        <h1 className='mt-2 text-3xl font-semibold'>
          {l('تعديل حدود الحقل', 'Edit field boundary')}
        </h1>
      </header>
      {!writable ? (
        <p role='status'>
          {l(
            'هذا الحقل للقراءة فقط.',
            'You have read-only access to this field.'
          )}
        </p>
      ) : (
        <Card className='p-4 sm:p-6'>
          <form onSubmit={submit} className='space-y-4'>
            <fieldset disabled={busy} className='min-w-0 space-y-4'>
              <p className='text-sm text-muted-foreground'>
                {l(
                  'ارسم مضلعًا جديدًا أو استورد الحدود. ستستخدم التحليلات اللاحقة الشكل المحفوظ الجديد.',
                  'Draw or import a boundary. Subsequent observations will use the newly saved shape.'
                )}
              </p>
              <BoundaryImport
                lang={language}
                onImport={(next, measured) => {
                  setPolygon(next);
                  setArea(measured);
                  setError('');
                }}
              />
              <MapEditor
                lang={language}
                value={polygon}
                onChange={setPolygon}
                onAreaChange={setArea}
                height={420}
              />
              {area !== null && (
                <p aria-live='polite' className='text-sm'>
                  {l('مساحة الحدود', 'Boundary area')}{' '}
                  <bdi>
                    {(area / 10000).toLocaleString(ar ? 'ar' : 'en', {
                      maximumFractionDigits: 3,
                    })}
                  </bdi>{' '}
                  {l('هكتار', 'ha')}
                </p>
              )}
              <div className='flex flex-wrap gap-3'>
                <Button type='submit' disabled={busy || !polygon || !changed}>
                  {busy
                    ? l('جارٍ الحفظ…', 'Saving…')
                    : l('حفظ الحدود', 'Save boundary')}
                </Button>
                <Button asChild variant='outline'>
                  <Link href={back}>{l('إلغاء', 'Cancel')}</Link>
                </Button>
              </div>
              {error && (
                <p role='alert' className='text-sm text-destructive'>
                  {error}
                </p>
              )}
            </fieldset>
          </form>
        </Card>
      )}
    </section>
  );
}
