'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMap } from 'react-leaflet'

const observationCredit = '<a href="/data-credits">Contains modified Copernicus Sentinel data</a>'

export function MapCredits({ mapbox = false, measurement = false, ar }: {
  mapbox?: boolean; measurement?: boolean; ar: boolean
}) {
  const map = useMap()
  const host = useRef<HTMLDivElement>(null)
  const id = useId()
  const [narrow, setNarrow] = useState(() => map.getSize().x < 440)
  const [open, setOpen] = useState(false)
  const compact = narrow && mapbox
  useEffect(() => {
    const resize = () => setNarrow(map.getSize().x < 440)
    map.on('resize', resize)
    resize()
    return () => { map.off('resize', resize) }
  }, [map])

  useEffect(() => {
    const control = map.attributionControl
    const node = control?.getContainer()
    const original = node?.parentElement
    if (!node || !original || !host.current) return
    control.setPrefix(false)
    host.current.appendChild(node)
    return () => { original.appendChild(node) }
  }, [map])

  useEffect(() => {
    if (!measurement) return
    map.attributionControl.addAttribution(observationCredit)
    return () => { map.attributionControl.removeAttribution(observationCredit) }
  }, [map, measurement])

  const frame = map.getContainer().parentElement
  return frame ? createPortal(
    <div dir="ltr" className="map-credits">
      {mapbox && <a className="map-credits-logo" href="https://www.mapbox.com/" aria-label="Mapbox"><img src="/mapbox-logo.svg" width="88" height="23" alt="Mapbox" /></a>}
      <div className="map-credits-links">
        <div ref={host} id={id} hidden={compact && !open} />
        {compact && <button type="button" aria-label={ar ? 'حقوق الخريطة' : 'Map credits'} aria-expanded={open}
          aria-controls={id} onClick={() => setOpen(!open)}>ⓘ</button>}
      </div>
    </div>, frame) : null
}
