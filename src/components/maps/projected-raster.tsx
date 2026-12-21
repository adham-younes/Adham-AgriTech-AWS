'use client';

import { useEffect, useId, useRef } from 'react';
import { latLngBounds, svgOverlay, type SVGOverlay, type Point } from 'leaflet';
import { useMap } from 'react-leaflet';
import type { Polygon } from 'geojson';

const svgNamespace = 'http://www.w3.org/2000/svg';

export type ProjectedImage = { url: string; corners: [number, number][]; polygon: Polygon };

export function ProjectedRaster({ url, corners, polygon, opacity = 1 }: ProjectedImage & { opacity?: number }) {
  const map = useMap();
  const overlay = useRef<SVGOverlay | null>(null);
  const clipId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  useEffect(() => {
    if (corners.length !== 4) return;
    const locations = corners.map(([lng, lat]) => [lat, lng] as [number, number]);
    const bounds = latLngBounds(locations);
    const origin = map.project(bounds.getNorthWest(), 0);
    const extent = map.project(bounds.getSouthEast(), 0).subtract(origin);
    if (extent.x <= 0 || extent.y <= 0) return;
    const project = (location: [number, number]) =>
      map.project(location, 0).subtract(origin).unscaleBy(extent).multiplyBy(1024);
    const [tl, tr, br, bl] = locations.map(project);
    const svg = document.createElementNS(svgNamespace, 'svg');
    svg.setAttribute('viewBox', '0 0 1024 1024');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.pointerEvents = 'none';

    // Values are sampled at pixel centres. Clip the displayed edge pixels to the
    // saved field perimeter, including holes, without changing those values.
    const fieldClip = document.createElementNS(svgNamespace, 'clipPath');
    fieldClip.id = clipId + 'field';
    const field = document.createElementNS(svgNamespace, 'path');
    field.setAttribute('d', polygon.coordinates.map(ring => ring.map(([lng, lat], i) => {
      const { x, y } = project([lat, lng]);
      return (i ? 'L' : 'M') + x + ' ' + y;
    }).join(' ') + ' Z').join(' '));
    field.setAttribute('clip-rule', 'evenodd');
    fieldClip.append(field);
    const pixels = document.createElementNS(svgNamespace, 'g');
    pixels.setAttribute('clip-path', 'url(#' + fieldClip.id + ')');
    svg.append(fieldClip, pixels);

    // Native image rows follow the sensor grid. Map each half to its three
    // projected corners so rotation is preserved at every zoom and latitude.
    function triangle(id: string, vertices: string, across: Point, down: Point) {
      const clip = document.createElementNS(svgNamespace, 'clipPath');
      clip.id = id;
      const path = document.createElementNS(svgNamespace, 'polygon');
      path.setAttribute('points', vertices);
      clip.append(path);
      svg.append(clip);
      const image = document.createElementNS(svgNamespace, 'image');
      image.setAttribute('href', url);
      image.setAttribute('width', '1');
      image.setAttribute('height', '1');
      image.setAttribute('preserveAspectRatio', 'none');
      image.setAttribute('clip-path', 'url(#' + id + ')');
      image.setAttribute('transform', 'matrix(' + [across.x, across.y, down.x, down.y, tl.x, tl.y].join(' ') + ')');
      image.style.imageRendering = 'pixelated';
      pixels.append(image);
    }
    triangle(clipId + 'a', '0,0 1,0 1,1', tr.subtract(tl), br.subtract(tr));
    triangle(clipId + 'b', '0,0 1,1 0,1', br.subtract(bl), bl.subtract(tl));

    const layer = svgOverlay(svg, bounds, { interactive: false }).addTo(map);
    overlay.current = layer;
    return () => { layer.remove(); overlay.current = null; };
  }, [map, corners, url, polygon, clipId]);

  useEffect(() => { overlay.current?.setOpacity(opacity); }, [map, corners, url, polygon, opacity]);
  return null;
}
