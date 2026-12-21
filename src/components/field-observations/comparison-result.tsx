'use client';
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import proj4 from 'proj4';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SpectralMap } from './observation-raster-maps';
import { useArabic } from './shared';
import {
  geoTiffMetadata,
  pairedChange,
  utmProjection,
  type Comparison,
  type ComparisonLayer,
} from '@/lib/geospatial/field-comparison';
import { IndexLegend } from './index-legend';
import { spectralColor } from '@/lib/geospatial/spectral-math';

function readFloats(encoded: string, count: number) {
  const raw = atob(encoded);
  if (raw.length !== 4 * count) throw Error('INVALID_GRID_SIZE');
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Float32Array.from({ length: count }, (_, i) =>
    view.getFloat32(i * 4, true)
  );
}
function save(file: Blob, name: string) {
  const url = URL.createObjectURL(file),
    link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const reading = (value: number) =>
  Number.isFinite(value) ? value.toFixed(4) : '—';
function renderRaster(
  values: Float32Array,
  width: number,
  height: number,
  layer: ComparisonLayer,
  index: Comparison['index']
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(width, height);
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (!Number.isFinite(value)) continue;
    if (layer !== 'change') {
      pixels.data.set(spectralColor(value, index), 4 * i);
      continue;
    }
    const t = Math.min(1, Math.abs(value)),
      end = value < 0 ? [122, 65, 138] : [15, 110, 80];
    for (let c = 0; c < 3; c++)
      pixels.data[4 * i + c] = Math.round(237 + (end[c] - 237) * t);
    pixels.data[4 * i + 3] = 240;
  }
  context.putImageData(pixels, 0, 0);
  return canvas.toDataURL('image/png');
}

export default function ComparisonResult({ result }: { result: Comparison }) {
  const ar = useArabic(),
    l = (a: string, b: string) => (ar ? a : b);
  const { grid, earlier, later } = result;
  const [layer, setLayer] = useState<ComparisonLayer>('change');
  const arrays = useMemo(() => {
    const count = grid.width * grid.height,
      a = readFloats(earlier.float32le, count),
      b = readFloats(later.float32le, count);
    return { earlier: a, later: b, change: pairedChange(a, b) };
  }, [earlier, later, grid]);
  const [pixel, setPixel] = useState(() =>
    Math.max(0, arrays.change.findIndex(Number.isFinite))
  );
  const [outside, setOutside] = useState(false),
    [exportError, setExportError] = useState(false);
  const row = Math.floor(pixel / grid.width),
    col = pixel % grid.width;
  const projection = useMemo(() => utmProjection(grid.epsg), [grid.epsg]);
  const onPoint = useCallback(
    (lng: number, lat: number) => {
      const [x, y] = proj4('EPSG:4326', projection, [lng, lat]);
      const c = Math.floor((x - grid.x) / grid.resolutionM),
        r = Math.floor((grid.y - y) / grid.resolutionM);
      const invalid = c < 0 || r < 0 || c >= grid.width || r >= grid.height;
      setOutside(invalid);
      if (!invalid) setPixel(r * grid.width + c);
    },
    [grid, projection]
  );
  const coords = proj4(projection, 'EPSG:4326', [
    grid.x + (col + 0.5) * grid.resolutionM,
    grid.y - (row + 0.5) * grid.resolutionM,
  ]);
  const mapIndex = useMemo(
    () => ({
      ...(layer === 'change' ? result.change : result[layer].stats),
      resolutionM: grid.resolutionM as 10 | 20,
      formula: result.formula,
      overlay: {
        dataUrl: renderRaster(
          arrays[layer],
          grid.width,
          grid.height,
          layer,
          result.index
        ),
        corners: grid.corners,
      },
    }),
    [layer, arrays, result, grid]
  );
  const period = (p: typeof earlier) => p.capturedAt.slice(0, 10);
  const filename = [result.index, period(earlier), period(later), layer].join(
    '_'
  );
  async function download() {
    setExportError(false);
    try {
      const { writeArrayBuffer } = await import('geotiff');
      const data = writeArrayBuffer(arrays[layer], geoTiffMetadata(grid));
      save(new Blob([data], { type: 'image/tiff' }), filename + '.tif');
    } catch {
      setExportError(true);
    }
  }
  function provenance() {
    const scene = (p: typeof earlier) => ({
      scene: p.sceneId,
      capturedAt: p.capturedAt,
      stats: p.stats,
    });
    save(
      new Blob(
        [
          JSON.stringify(
            {
              field: result.field,
              source: result.source,
              index: result.index,
              formula: result.formula,
              unit: 'dimensionless',
              earlier: scene(earlier),
              later: scene(later),
              layer,
              change: result.change,
              grid,
              nodata: 'NaN',
              difference: 'later minus earlier on jointly valid pixels',
              acceptedSceneClasses: result.includeWater ? [4, 5, 6] : [4, 5],
            },
            null,
            2
          ),
        ],
        { type: 'application/json' }
      ),
      filename + '.json'
    );
  }
  const layers: Record<ComparisonLayer, string> = {
    earlier: l('التاريخ الأول', 'Earlier date'),
    later: l('التاريخ الثاني', 'Later date'),
    change: l('التغير', 'Change'),
  };
  return (
    <Card className='min-w-0 space-y-3 p-4 sm:p-6'>
      <header>
        <h2 className='text-xl font-semibold'>
          {result.field.name} · <bdi>{result.index}</bdi>
        </h2>
        <p className='text-sm text-muted-foreground'>
          {l('رصد بصري للسطح','Optical surface observations')} ·{' '}
          <bdi>
            {grid.resolutionM} {l('م لكل بكسل','m per pixel')}
          </bdi>
        </p>
      </header>
      <dl className='grid gap-2 text-sm sm:grid-cols-2'>
        {(
          [
            ['earlier', earlier],
            ['later', later],
          ] as const
        ).map(([key, p]) => (
          <div key={key} className='rounded-md border p-3'>
            <dt>{layers[key]}</dt>
            <dd>
              <time dateTime={p.capturedAt} dir='ltr'>
                {p.capturedAt.slice(0, 16).replace('T', ' ')} UTC
              </time>
              <p className='mt-1 text-xs text-muted-foreground'>
                {l('بكسلات الحقل الصالحة','Valid field pixels')} · <bdi>{p.stats.validPixels}/{p.stats.insidePixels}</bdi>
              </p>
            </dd>
          </div>
        ))}
      </dl>
      <div
        role='group'
        aria-label={l('طبقة الخريطة', 'Map layer')}
        className='flex flex-wrap gap-2'
      >
        {(Object.keys(layers) as ComparisonLayer[]).map(k => (
          <Button
            key={k}
            size='sm'
            variant={layer === k ? 'default' : 'outline'}
            aria-pressed={layer === k}
            onClick={() => setLayer(k)}
          >
            {layers[k]}
          </Button>
        ))}
      </div>
      <SpectralMap
        polygon={result.field.polygon}
        index={mapIndex}
        onPoint={onPoint}
      />
      <IndexLegend index={result.index} ar={ar} change={layer === 'change'} />
      <p className='text-sm'>
        {l(
          'متوسط التغير للبكسلات الصالحة في التاريخين',
          'Mean change on jointly valid pixels'
        )}{' '}
        <bdi>{reading(result.change.mean ?? NaN)}</bdi> ·{' '}
        <bdi>
          {result.change.validPixels}/{result.change.insidePixels} (
          {(result.change.coverage * 100).toFixed(1)}%)
        </bdi>
      </p>
      <div className='space-y-2 rounded-md border p-3'>
        <h3 className='font-medium'>{l('فحص بكسل', 'Inspect a pixel')}</h3>
        <p className='text-xs text-muted-foreground'>
          {l(
            'اختر موقعًا على الخريطة أو حدّد الصف والعمود. الشرطة تعني عدم وجود قراءة صالحة.',
            'Select a point on the map or enter its row and column. A dash indicates no valid reading.'
          )}
        </p>
        <div className='flex flex-wrap gap-3'>
          {(['row', 'column'] as const).map((axis, i) => (
            <label className='text-sm' key={axis}>
              {i === 0 ? l('الصف', 'Row') : l('العمود', 'Column')}{' '}
              <input
                type='number'
                min={1}
                max={i === 0 ? grid.height : grid.width}
                value={1 + (i === 0 ? row : col)}
                className='ms-1 w-20 rounded border bg-background p-1'
                onChange={e => {
                  const n = e.target.valueAsNumber - 1;
                  if (
                    Number.isInteger(n) &&
                    n >= 0 &&
                    n < (i === 0 ? grid.height : grid.width)
                  ) {
                    setOutside(false);
                    setPixel(
                      i === 0 ? n * grid.width + col : row * grid.width + n
                    );
                  }
                }}
              />
            </label>
          ))}
        </div>
        {outside ? (
          <p role='status'>
            {l(
              'النقطة خارج شبكة الراستر.',
              'This point is outside the raster grid.'
            )}
          </p>
        ) : (
          <output className='block space-y-1 text-sm'>
            <span dir='ltr' className='block'>
              {coords[1].toFixed(6)}, {coords[0].toFixed(6)}
            </span>
            <span>
              {Object.entries(layers).map(([k, label]) => (
                <span key={k} className='me-4'>
                  {label}{' '}
                  <bdi>{reading(arrays[k as ComparisonLayer][pixel])}</bdi>
                </span>
              ))}
            </span>
          </output>
        )}
        {!outside && Number.isFinite(arrays.change[pixel]) && <Link className="inline-flex min-h-11 items-center text-primary underline" href={'/dashboard/crop-monitoring/new?' + new URLSearchParams({
          field_id: result.field.id, index: result.index, lat: coords[1].toFixed(6), lng: coords[0].toFixed(6),
          earlier: period(earlier), later: period(later),
        })}>{l('سجّل معاينة لهذه النقطة', 'Record a visit at this point')}</Link>}
      </div>
      <p className='break-words text-xs text-muted-foreground'>
        <bdi>{result.formula}</bdi> ·{' '}
        {l(
          'المؤشر والتغير بلا وحدة. التغير يساوي القراءة اللاحقة ناقص السابقة.',
          'Index and change are dimensionless. Change is the later reading minus the earlier reading.'
        )}{' '}
        {result.includeWater
          ? l('يشمل التحليل النبات والتربة المكشوفة والمياه الصافية.', 'The analysis includes vegetation, bare ground and clear water.')
          : l('يشمل التحليل النبات والتربة المكشوفة فقط.', 'The analysis includes vegetation and bare ground.')}
      </p>
      <div className='flex flex-wrap gap-2'>
        <Button variant='outline' onClick={download}>
          {l('تنزيل الطبقة بصيغة GeoTIFF', 'Download layer as GeoTIFF')}
        </Button>
        <Button variant='outline' onClick={provenance}>
          {l('تنزيل مصادر البيانات', 'Download provenance')}
        </Button>
      </div>
      {exportError && (
        <p role='alert'>
          {l('تعذّر إنشاء الملف.', 'The file could not be created.')}
        </p>
      )}
    </Card>
  );
}
