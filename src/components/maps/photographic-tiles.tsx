'use client';

import { useEffect, useState } from 'react';
import { TileLayer, useMap } from 'react-leaflet';
import { ArcgisDetailLayer } from './arcgis-detail-layer';
import { photographicLayers } from '@/lib/maps/field-basemaps';

export function PhotographicTiles({ onBaseError }: { onBaseError?: () => void }) {
  const map = useMap();
  const [visible, setVisible] = useState<string[]>([]);
  useEffect(() => {
    function update() {
      const viewport = map.getBounds(), zoom = map.getZoom();
      const ids = photographicLayers.filter(source => {
        if (zoom < (source.minZoom ?? 0)) return false;
        const bounds = source.bounds;
        return !bounds || viewport.intersects([[bounds[1], bounds[0]], [bounds[3], bounds[2]]]);
      }).map(source => source.id);
      setVisible(previous => ids.join() === previous.join() ? previous : ids);
    }
    update();
    map.on('moveend zoomend', update);
    return () => { map.off('moveend zoomend', update); };
  }, [map]);
  return <>{photographicLayers.map((source, order) => visible.includes(source.id) && (
    <TileLayer key={source.id} url={source.tiles} attribution={source.attribution}
      minZoom={source.minZoom ?? 0} maxZoom={19} maxNativeZoom={source.maxNativeZoom} zIndex={order + 1}
      bounds={source.bounds && [[source.bounds[1], source.bounds[0]], [source.bounds[3], source.bounds[2]]]}
      eventHandlers={order === 0 && onBaseError ? { tileerror: onBaseError } : undefined}
    />
  ))}<ArcgisDetailLayer /></>;
}
