'use client';

import { useEffect, useState } from 'react';
import { latLngBounds } from 'leaflet';
import { GeoJSON, MapContainer, TileLayer, ScaleControl, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { Polygon } from 'geojson';
import type { SpectralIndex } from '@/lib/geospatial/earth-search';
import { MapCredits } from '../maps/map-credits';
import { mapboxSatellite } from '@/lib/maps/field-basemaps';
import { PhotographicTiles } from '../maps/photographic-tiles';
import { ProjectedRaster, type ProjectedImage } from '../maps/projected-raster';
import { useArabic } from './shared';

type MapProps = ProjectedImage & { onPoint?: (lng: number, lat: number) => void };

function FieldViewport({ polygon, onPoint }: Pick<MapProps, 'polygon' | 'onPoint'>) {
  const map = useMap();
  useEffect(() => {
    const locations = polygon.coordinates[0].map(([lng, lat]) => [lat, lng] as [number, number]);
    map.fitBounds(latLngBounds(locations), { padding: [32, 32], maxZoom: 18, animate: false });
  }, [map, polygon]);
  useMapEvents({ click: event => onPoint?.(event.latlng.lng, event.latlng.lat) });
  return null;
}

function ObservationMap({ url, corners, polygon, onPoint, resolutionM }: MapProps & { resolutionM?: number }) {
  const ar = useArabic();
  const [opacity, setOpacity] = useState(82);
  const [fallback, setFallback] = useState(false);
  const first = corners[0];
  if (!first) return null;
  return <div className="isolate overflow-hidden rounded-lg border border-border">
    <label className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
      {ar ? 'شفافية طبقة القياس' : 'Measurement layer opacity'}
      <input type="range" min={0} max={100} step={5} dir="ltr" value={opacity}
        aria-valuetext={opacity + '%'} onChange={event => setOpacity(Number(event.target.value))}
        className="min-h-9 max-w-36 accent-primary" />
      <bdi>{opacity}%</bdi>
      {resolutionM && <span>{ar ? 'حجم بكسل القياس' : 'Measurement pixel size'} · <bdi>{resolutionM} {ar ? 'م' : 'm'}</bdi></span>}
    </label>
    <div role="group" aria-label={ar ? 'القياس على صورة الحقل' : 'Measurement on the field image'}
      className="relative isolate overflow-hidden [&_.leaflet-control-attribution]:max-w-full [&_.leaflet-control-attribution]:text-[10px] [&_.leaflet-bottom]:max-w-full">
      <MapContainer center={[first[1], first[0]]} zoom={15} maxZoom={19} minZoom={1}
        scrollWheelZoom={false} className={'h-[clamp(310px,52vh,440px)] w-full' + (onPoint ? ' cursor-crosshair' : '')}>
        {mapboxSatellite && !fallback ? <TileLayer url={mapboxSatellite.url} attribution={mapboxSatellite.attribution}
          referrerPolicy="origin" maxZoom={19} eventHandlers={{tileerror: () => setFallback(true)}} /> : <PhotographicTiles />}
        <MapCredits mapbox={Boolean(mapboxSatellite) && !fallback} measurement ar={ar} />
        <FieldViewport polygon={polygon} onPoint={onPoint} />
        <ProjectedRaster url={url} corners={corners} polygon={polygon} opacity={opacity / 100} />
        <GeoJSON key={JSON.stringify(polygon)} data={polygon} pane="markerPane" interactive={false}
          style={{ color: '#f7f5e9', weight: 2, fill: false, opacity: 0.95 }} />
        <ScaleControl imperial={false} position="topright" />
      </MapContainer>
    </div>

  </div>;
}

export function SpectralMap({ polygon, index, onPoint }: {
  polygon: Polygon; index: SpectralIndex; onPoint?: MapProps['onPoint'];
}) {
  if (!index.overlay) return null;
  return <ObservationMap polygon={polygon} url={index.overlay.dataUrl} corners={index.overlay.corners}
    resolutionM={index.resolutionM} onPoint={onPoint} />;
}

export function RadarMap(props: MapProps) { return <ObservationMap {...props} />; }
