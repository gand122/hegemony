import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Crosshair, Globe2, Layers3, Maximize, Minus, Plus } from 'lucide-react'
import type { Map as LibreMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { countries, isCountryId, type CountryId } from '../data/countries'
import { t } from '../i18n'
import { atlasStyle, countryPaint } from '../map/style'

const overviewZoom = (w: number) => Math.log2(Math.max(490, w * 1.015) / 512)
const home: [number, number] = [9, 31]
const coordinate = (n: number, positive: string, negative: string) =>
  Math.abs(n).toFixed(1) + '° ' + (n >= 0 ? positive : negative)
type Props = {
  selected: CountryId
  onSelect: (id: CountryId) => void
  expand?: () => void
  large?: boolean
  initialFocus?: CountryId | null
}

export function Atlas({ selected, onSelect, expand, large = false, initialFocus = null }: Props) {
  const mount = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LibreMap | undefined>(undefined)
  const selectRef = useRef(onSelect)
  const current = useRef(selected)
  const focusAtMount = useRef(initialFocus)
  const updateMarkers = useRef<((id: CountryId) => void) | undefined>(undefined)
  const [status, setStatus] = useState<'loading' | 'ready' | 'static'>('loading')
  const [layerMenu, setLayerMenu] = useState(false)
  const [political, setPolitical] = useState(true)
  const [center, setCenter] = useState<[number, number]>(home)
  const [zoom, setZoom] = useState(0)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    selectRef.current = onSelect
  }, [onSelect])
  useEffect(() => {
    const old = current.current
    current.current = selected
    const map = mapRef.current
    if (!map || status !== 'ready') return
    map.setFeatureState({ source: 'world', id: old }, { selected: false })
    map.setFeatureState({ source: 'world', id: selected }, { selected: true })
    map.setFilter('selection', ['==', ['get', 'iso'], selected])
    updateMarkers.current?.(selected)
  }, [selected, status])

  useEffect(() => {
    const host = mount.current
    if (!host) return
    let disposed = false
    let unavailable = false
    let map: LibreMap | undefined
    let sizeObserver: ResizeObserver | undefined
    async function init() {
      const [{ Map }, { addAtlasMarkers }] = await Promise.all([
        import('maplibre-gl'),
        import('../map/markers'),
      ])
      if (disposed || !host) return
      const focus = focusAtMount.current
      const origin = focus ? countries[focus].capitalPosition : home
      map = new Map({
        container: host,
        style: atlasStyle(current.current),
        center: origin,
        zoom: overviewZoom(host.clientWidth) + (focus ? 1.4 : 0),
        minZoom: -0.8,
        maxZoom: 5,
        dragRotate: false,
        touchPitch: false,
        pitchWithRotate: false,
        attributionControl: false,
        canvasContextAttributes: { antialias: true },
        locale: { 'Map.Title': t.mapAction, 'Marker.Title': t.capital },
      })
      const liveMap = map
      mapRef.current = map
      map.touchZoomRotate.disableRotation()
      map.scrollZoom.disable()
      const showStatic = () => {
        unavailable = true
        if (!disposed) setStatus('static')
      }
      map.on('error', showStatic)
      map.on('webglcontextlost', showStatic)
      map.on('click', 'land', (event) => {
        const id: unknown = event.features?.[0]?.properties.iso
        if (isCountryId(id)) selectRef.current(id)
      })
      map.on('mousemove', 'land', (event) => {
        const id: unknown = event.features?.[0]?.properties.iso
        liveMap.getCanvas().style.cursor = isCountryId(id) ? 'pointer' : ''
      })
      map.on('mouseleave', 'land', () => {
        liveMap.getCanvas().style.cursor = ''
      })
      map.on('moveend', () => {
        if (disposed) return
        const c = liveMap.getCenter().wrap()
        setCenter([c.lng, c.lat])
        setZoom(liveMap.getZoom())
      })
      map.on('load', () => {
        if (disposed || unavailable) return
        updateMarkers.current = addAtlasMarkers(liveMap, (id) => selectRef.current(id))
        setCenter(origin)
        setZoom(liveMap.getZoom())
        setStatus('ready')
      })
      sizeObserver = new ResizeObserver(() => liveMap.resize())
      sizeObserver.observe(host)
    }
    void init().catch(() => {
      if (!disposed) setStatus('static')
    })
    return () => {
      disposed = true
      sizeObserver?.disconnect()
      map?.remove()
      mapRef.current = undefined
      updateMarkers.current = undefined
    }
  }, [])

  useEffect(() => {
    if (!layerMenu) return
    const dismiss = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setLayerMenu(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLayerMenu(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', key)
    }
  }, [layerMenu])

  function changeLayer(usePolitical: boolean) {
    const map = mapRef.current
    if (!map || status !== 'ready') return
    map.setPaintProperty('land', 'fill-color', usePolitical ? countryPaint : '#909783')
    map.setPaintProperty('borders', 'line-opacity', usePolitical ? 0.94 : 0.18)
    setPolitical(usePolitical)
    setLayerMenu(false)
  }
  function changeZoom(delta: number) {
    const map = mapRef.current
    if (map) map.jumpTo({ zoom: Math.min(5, Math.max(-0.8, map.getZoom() + delta)) })
  }
  return (
    <section
      className={'panel atlas-panel' + (large ? ' atlas-large' : '')}
      aria-label={t.worldMap}
    >
      <div className="panel-head">
        <h2>
          <Globe2 />
          {t.worldMap}
        </h2>
        <div className="map-top-actions">
          <div className="layer-wrap" ref={menuRef}>
            <button
              className="layer-button"
              disabled={status !== 'ready'}
              aria-expanded={layerMenu}
              aria-label={t.layer + ' · ' + (political ? t.political : t.terrain)}
              onClick={() => setLayerMenu(!layerMenu)}
            >
              <Layers3 size={14} />
              {political ? t.political : t.terrain}
              <ChevronDown size={12} />
            </button>
            {layerMenu && (
              <div className="layer-menu">
                {[true, false].map((p) => (
                  <button key={String(p)} onClick={() => changeLayer(p)}>
                    {p ? t.political : t.terrain}
                    {political === p && <Check size={14} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          {expand && (
            <button className="map-expand" onClick={expand} aria-label={t.expandMap}>
              <Maximize size={16} />
            </button>
          )}
        </div>
      </div>
      <div className={'atlas-body mode-' + status} data-testid="atlas" data-status={status}>
        <div ref={mount} className="map-host" />
        {status === 'ready' && (
          <>
            <div className="compass" aria-hidden="true">
              <span>N</span>
              <i />
            </div>
            <div className="map-zoom">
              <div>
                <button onClick={() => changeZoom(0.65)} disabled={zoom >= 5} aria-label={t.zoomIn}>
                  <Plus size={16} />
                </button>
                <button
                  onClick={() => changeZoom(-0.65)}
                  disabled={zoom <= -0.8}
                  aria-label={t.zoomOut}
                >
                  <Minus size={16} />
                </button>
              </div>
              <button
                onClick={() => {
                  if (mount.current)
                    mapRef.current?.jumpTo({
                      center: home,
                      zoom: overviewZoom(mount.current.clientWidth),
                    })
                }}
                aria-label={t.resetView}
              >
                <Crosshair size={16} />
              </button>
            </div>
          </>
        )}
        {status !== 'ready' && (
          <span className="map-state">
            {status === 'static' ? t.atlasUnavailable : t.mapLoading}
          </span>
        )}
        <span className="map-credit">Natural Earth</span>
      </div>
      <div className="map-footer">
        {status === 'ready' ? (
          <>
            <div className="legend">
              <span>
                <i className={political ? 'land-key' : 'land-key outline'} />
                {t.selectedCountry}
              </span>
              <span>
                <i className="capital-key" />
                {t.capitals}
              </span>
            </div>
            <span className="coordinates">
              <Crosshair size={12} />
              {coordinate(center[1], 'N', 'S')} &nbsp; {coordinate(center[0], 'E', 'W')}
            </span>
          </>
        ) : (
          <span className="coordinates">Natural Earth · 1:50 000 000</span>
        )}
      </div>
    </section>
  )
}
