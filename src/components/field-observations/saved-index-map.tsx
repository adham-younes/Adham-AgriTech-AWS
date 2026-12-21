'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import type { Polygon } from 'geojson';
import type { FieldSpectralResult } from '@/lib/geospatial/earth-search';
import type { IndexName } from '@/lib/geospatial/spectral-math';
import { IndexLegend } from './index-legend';

const SpectralMap = dynamic(() => import('./observation-raster-maps').then(m => m.SpectralMap), { ssr: false });
export type SavedOptical = { polygon: Polygon; result: FieldSpectralResult };

export function SavedIndexMap({ image, ar }: { image: SavedOptical; ar: boolean }) {
  const [index, setIndex] = useState<IndexName>('NDVI');
  const selected = image.result.indices[index];
  return <div className="space-y-3">
    <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
      {ar ? 'طبقة المؤشر' : 'Index layer'}
      <select className="rounded-md border border-input bg-background p-2" value={index} onChange={e => setIndex(e.target.value as IndexName)}>
        {Object.keys(image.result.indices).map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    {selected?.quality === 'valid' && selected.overlay ? <>
      <IndexLegend index={index} palette={selected.colorScale ?? 'NDVI'} ar={ar} />
      <p className="text-xs text-muted-foreground">
        {ar ? 'بكسلات صالحة داخل الحقل' : 'Valid pixels inside the field'} · <bdi>{selected.validPixels}/{selected.insidePixels}</bdi>
      </p>
      <SpectralMap index={selected} polygon={image.polygon} />
    </> : <p role="status">{ar ? 'التغطية الصالحة لا تكفي لرسم طبقة هذا المؤشر.' : 'Too few valid field pixels to map this index.'}</p>}
  </div>;
}
