'use client'

import { useEffect, useState } from 'react'
import { TileLayer, useMap } from 'react-leaflet'
import { creditedLevel, detailZoom, fetchDetailPhoto, type CreditedLevel, type DetailPhoto } from '@/lib/maps/licensed-imagery'

export function ArcgisDetailLayer() {
  const map = useMap()
  const [photo, setPhoto] = useState<DetailPhoto | null>(null)
  const [level, setLevel] = useState<CreditedLevel | null>(null)
  useEffect(() => {
    let mounted = true
    let loading = false
    function update() {
      const zoom = Math.floor(map.getZoom())
      if (zoom < detailZoom) { setLevel(null); return }
      if (photo) {
        const next = creditedLevel(photo, map.getBounds(), zoom)
        setLevel(previous => previous?.nativeZoom === next?.nativeZoom && previous?.attribution === next?.attribution ? previous : next)
        return
      }
      if (loading) return
      const result = fetchDetailPhoto()
      if (!result) return
      loading = true
      result.then(value => { if (mounted) setPhoto(value) }).catch(() => {})
    }
    update()
    map.on('moveend zoomend', update)
    return () => { mounted = false; map.off('moveend zoomend', update) }
  }, [map, photo])
  if (!photo || !level) return null
  return <TileLayer key={level.nativeZoom} url={photo.tiles} attribution={level.attribution} maxNativeZoom={level.nativeZoom} minZoom={detailZoom} maxZoom={19} zIndex={5} referrerPolicy="origin"/>
}
