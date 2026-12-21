'use client';
import { useState } from 'react';
import type { Polygon } from 'geojson';
import { Button } from '@/components/ui/button';
import {
  importBoundary,
  MAX_BOUNDARY_BYTES,
} from '@/lib/geospatial/import-boundary';

const errors: Record<string, [string, string]> = {
  INVALID_GEOJSON: [
    'تعذر قراءة JSON. تحقّق من الملف أو النص.',
    'Could not read the JSON. Check the file or pasted text.',
  ],
  UNSUPPORTED_CRS: [
    'حوّل الإحداثيات إلى WGS84 بالترتيب خط طول ثم خط عرض.',
    'Reproject to WGS84 and use longitude, latitude order.',
  ],
  SINGLE_FIELD_REQUIRED: [
    'اختر حقلًا واحدًا لكل عملية استيراد.',
    'Use one field feature per import.',
  ],
  POLYGON_REQUIRED: [
    'أرسل مضلعًا واحدًا من نوع Polygon.',
    'Supply one Polygon geometry.',
  ],
  UNCLOSED_RING: [
    'يجب أن تتطابق أول وآخر نقطة لكل حلقة.',
    'The first and last point of every ring must match.',
  ],
  INVALID_COORDINATES: [
    'تحقّق من ترتيب الإحداثيات. يغطي المحرك خطوط العرض من 80° جنوبًا حتى 84° شمالًا.',
    'Check coordinate order. The engine supports latitudes from 80°S to 84°N.',
  ],
  BOUNDARY_TOO_LARGE: [
    'الملف أو عدد الرؤوس يتجاوز الحد. الحد الأقصى للملف 100 كيلوبايت.',
    'The file or vertex count exceeds the limit. Files may be up to 100 kB.',
  ],
  SELF_INTERSECTING_RING: [
    'يتقاطع حد الحقل مع نفسه. صحّح ترتيب الرؤوس.',
    'The boundary crosses itself. Check the vertex order.',
  ],
  FIELD_AREA_OUT_OF_RANGE: [
    'يجب أن تكون المساحة أكبر من صفر وحتى 1,000 هكتار.',
    'Area must be greater than zero and at most 1,000 hectares.',
  ],
};
export function BoundaryImport({
  lang,
  onImport,
}: {
  lang: 'ar' | 'en';
  onImport: (polygon: Polygon, area: number) => void;
}) {
  const ar = lang === 'ar',
    l = (a: string, b: string) => (ar ? a : b);
  const [text, setText] = useState(''),
    [reading, setReading] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState(false);
  function showError(e: unknown) {
    const key = e instanceof Error ? e.message : '';
    setError(true);
    setMessage(
      errors[key]?.[ar ? 0 : 1] ??
        l(
          'تحقّق من الرؤوس وحلقات المضلع.',
          'Check the vertices and polygon rings.'
        )
    );
  }
  function apply(raw: string) {
    try {
      const { polygon, areaM2 } = importBoundary(raw);
      onImport(polygon, areaM2);
      setError(false);
      setText('');
      setMessage(
        l(
          'أُضيفت الحدود إلى النموذج. احفظ لاعتمادها.',
          'Boundary added to the form. Save to apply it.'
        )
      );
    } catch (e) {
      showError(e);
    }
  }
  return (
    <section className='rounded-lg border border-border p-3'>
      <h3 className='font-medium'>
        {l('استيراد حدود GeoJSON', 'Import GeoJSON boundary')}
      </h3>
      <div className='mt-3 space-y-3'>
        <p className='text-sm text-muted-foreground'>
          {l(
            'اختر ملف حقل واحد أو الصق حدوده بصيغة GeoJSON ‏(WGS84).',
            'Upload or paste a single field boundary in GeoJSON (WGS84).'
          )}
        </p>
        <label className='block space-y-1 text-sm'>
          {l('ملف GeoJSON', 'GeoJSON file')}
          <input
            aria-label={l('ملف GeoJSON', 'GeoJSON file')}
            type='file'
            accept='.geojson,.json,application/geo+json,application/json'
            disabled={reading}
            className='block max-w-full'
            onChange={async e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              if (file.size > MAX_BOUNDARY_BYTES) {
                showError(Error('BOUNDARY_TOO_LARGE'));
                return;
              }
              setReading(true);
              try {
                apply(await file.text());
              } catch (e) {
                showError(e);
              } finally {
                setReading(false);
              }
            }}
          />
        </label>
        <label className='block space-y-1 text-sm'>
          {l('نص GeoJSON', 'GeoJSON text')}
          <textarea
            aria-label={l('نص GeoJSON', 'GeoJSON text')}
            value={text}
            onChange={e => {
              setText(e.target.value);
              setMessage('');
            }}
            rows={3}
            dir='ltr'
            spellCheck={false}
            maxLength={100000}
            className='block w-full rounded border bg-background p-2 font-mono text-xs'
          />
        </label>
        <Button
          type='button'
          size='sm'
          variant='outline'
          disabled={reading || !text.trim()}
          onClick={() => apply(text)}
        >
          {l('استخدام هذه الحدود', 'Use this boundary')}
        </Button>
        {message && (
          <p
            role={error ? 'alert' : 'status'}
            className={
              error
                ? 'text-sm text-destructive'
                : 'text-sm text-muted-foreground'
            }
          >
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
