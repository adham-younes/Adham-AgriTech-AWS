import type { AnalysisIndex } from '@/lib/geospatial/index-catalog';
import { spectralGradient } from '@/lib/geospatial/spectral-math';

const descriptions: Record<AnalysisIndex, [string, string]> = {
  NDVI: ['تباين الغطاء النباتي', 'Vegetation greenness'],
  EVI: ['استجابة الغطاء النباتي المحسّنة', 'Enhanced vegetation response'],
  NDRE: ['استجابة النبات في نطاق الحافة الحمراء', 'Vegetation red-edge response'],
  NDMI: ['استجابة الغطاء النباتي لمحتواه المائي', 'Canopy moisture response'],
  SAVI: ['غطاء نباتي مع تصحيح أثر التربة', 'Soil-adjusted vegetation response'],
  MSAVI2: ['غطاء نباتي مع تصحيح متغير لأثر التربة', 'Modified soil-adjusted vegetation response'],
  GNDVI: ['استجابة الغطاء النباتي للضوء الأخضر', 'Green-band vegetation response'],
  NDWI: ['استجابة المياه السطحية', 'Surface water response'],
  MNDWI: ['استجابة المياه السطحية المعدّلة', 'Modified surface water response'],
  BSI: ['استجابة التربة المكشوفة', 'Bare soil response'],
  NBR: ['تباين الانعكاس في نطاقَي تحت الحمراء', 'Near- and shortwave-infrared contrast'],
};

export function IndexLegend({ index, palette = index, ar, change = false }: {
  index: AnalysisIndex; palette?: AnalysisIndex; ar: boolean; change?: boolean;
}) {
  return <div className="space-y-2 text-xs text-muted-foreground">
    <p><bdi>{index}</bdi> · {descriptions[index][ar ? 0 : 1]} · {ar ? 'مؤشر بلا وحدة' : 'Unitless index'} · {ar ? 'شفاف = بلا قراءة' : 'Transparent = no reading'}</p>
    <div aria-hidden className="h-2 rounded" style={{background: change
      ? 'linear-gradient(to right,#7a418a 0%,#ededed 50%,#0f6e50 100%)'
      : spectralGradient(palette)}} />
    <div dir="ltr" className="flex justify-between tabular-nums">
      <span>≤ −1 {change && (ar ? 'انخفاض' : 'Decrease')}</span>
      <span>0 {change && (ar ? 'ثبات' : 'No change')}</span>
      <span>≥ +1 {change && (ar ? 'ارتفاع' : 'Increase')}</span>
    </div>

  </div>;
}
