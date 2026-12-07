// HAYYAK Geo Intelligence (حيّاك — الذكاء الجغرافي): the campaign's operations map.
// Real map engine (MapLibre GL JS), real imagery and terrain, live line records from the backend session.
// Loaded lazily (App.tsx) so the gateway and visitor pages never download the map engine.
//
// Privacy: markers are campaign FACILITIES and the lines ASSIGNED to them, never where a visitor is.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import maplibregl, { type GeoJSONSource, type Map as MLMap, type Marker } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { api, ApiError, USE_MOCK, hasDemoSession } from '../shared/api'
import type { Alert, DemoEvent, HostLine } from '../shared/types'
import { ICONS, Ico } from '../site/Art'
import { BASEMAPS, IMAGERY, buildStyle, type BasemapId } from './basemaps'
import {
  ASSIST_POINTS, FACILITIES, GROUPS, KIND_AR, PRESETS, PROVIDERS, REAL_PLACES, buildModel, circle, facilityById, facilityGroups,
  groupOf, kindOf, matchCount, providerName, type Filters, type Model, type Preset, type ProviderId, type Stats, type Ticket,
} from './geoData'
import { SUGGESTIONS, describe, respond, understand, validate, type GeoCommand, type LayerId } from './geoAgent'
import './geo.css'
import { ProviderMark } from '../ui/ProviderMark'

// Real photographs of the city (Wikimedia Commons, see /credits.html). The facility itself is a demo placement.
const CITY_PHOTO: Record<'makkah' | 'madinah' | 'jeddah', { src: string; credit: string }> = {
  makkah: { src: '/img/makkah-aerial.webp', credit: 'المسجد الحرام · Wurzelgnohm, CC0' },
  madinah: { src: '/img/madinah.webp', credit: 'المسجد النبوي · Anaya Ki Family, CC BY-SA 3.0' },
  jeddah: { src: '/img/jeddah.webp', credit: 'جدة التاريخية · xiquinhosilva, CC BY 4.0' },
}

const POLL_MS = 5000
const STALE_MS = 30_000
const svg = (name: string, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name] ?? ''}"/></svg>`
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
/** Set our classes without dropping MapLibre's own (maplibregl-marker…), which position the marker */
const setCls = (el: HTMLElement, cls: string) => { el.className = [cls, ...[...el.classList].filter((c) => c.startsWith('maplibregl-'))].join(' ') }
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const clock = (d: Date | string) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch { return false }
}

// Lite mode (issue #21): the presentation laptop runs the local model (qwen3:14b) and has ~2 GB of GPU left, so on the
// team's presenter session the map starts flat (no globe, no terrain, no opening flight) at 1x pixel density.
// Judges' phones have their own demo session and get the full experience. ?full forces full, ?lite forces lite.
const flags = location.search + location.hash
const LITE = /[?&]lite\b/.test(flags) || (!/[?&]full\b/.test(flags) && !hasDemoSession())

let rtlRequested = false
function ensureRtlPlugin() {
  if (rtlRequested) return
  rtlRequested = true
  // Arabic street and place names in the basemap need this to shape right-to-left. Bundled locally (public/vendor).
  maplibregl.setRTLTextPlugin(`${import.meta.env.BASE_URL}vendor/mapbox-gl-rtl-text-0.3.0.js`, true).catch(() => { /* labels still draw */ })
}

const LAYER_INFO: { id: LayerId; ar: string; hint: string; opacity?: boolean }[] = [
  { id: 'facilities', ar: 'منشآت الحملة', hint: 'السكن ومكتب الوصول، مع عدد الخطوط المخصصة لكل منشأة' },
  { id: 'areas', ar: 'مناطق المجموعات المخصصة', hint: 'المنطقة التي تقيم فيها كل مجموعة حسب إعداد الحملة', opacity: true },
  { id: 'density', ar: 'تركّز الخطوط التي تحتاج مساعدة', hint: 'من سجلات الخطوط في كل منشأة. ليست خريطة تغطية أو قوة إشارة', opacity: true },
  { id: 'resolved', ar: 'ما حُلّ مؤخراً', hint: 'شحن أو تفعيل مسجّل في آخر 30 دقيقة' },
  { id: 'assist', ar: 'نقاط المساعدة (تجريبية)', hint: 'مواقع للعرض، ليست متاجر موثّقة' },
  { id: 'landmarks', ar: 'المعالم والمطارات', hint: 'إحداثيات عامة لأماكن حقيقية' },
]

type Layers = Record<LayerId, boolean>
type StepState = 'pending' | 'active' | 'done' | 'failed'
interface Step { label: string; detail: string; state: StepState; ms?: number }
interface Turn { id: number; text: string; steps: Step[]; answer?: string; commands?: string[]; rejected?: number }

interface Data { lines: HostLine[]; alerts: Alert[]; tickets: Ticket[]; events: DemoEvent[]; groupName: string; syncedAt: Date | null }

export default function GeoIntel() {
  const rootRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MLMap | null>(null)
  const markers = useRef(new Map<string, { m: Marker; el: HTMLElement }>())
  const staticMarkers = useRef<{ layer: LayerId; m: Marker; el: HTMLElement }[]>([])

  const [webgl] = useState(hasWebGL)
  const [mapError, setMapError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [listView, setListView] = useState(!webgl)
  const [basemap, setBasemap] = useState<BasemapId>('hybrid')
  const [terrain, setTerrain] = useState(false)
  const [globe, setGlobe] = useState(!LITE)
  const [layers, setLayers] = useState<Layers>({ facilities: true, areas: true, density: false, resolved: true, assist: false, landmarks: true })
  const [opacity, setOpacity] = useState({ areas: 0.35, density: 0.7 })
  const [filters, setFilters] = useState<Filters>({ provider: 'all', kind: 'all' })
  const [highlight, setHighlight] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState<string | null>(null)
  const [panel, setPanel] = useState<'layers' | null>(null)
  const [agentOpen, setAgentOpen] = useState(false)
  const [full, setFull] = useState(false)
  const [zoom, setZoom] = useState(4)
  const [data, setData] = useState<Data>({ lines: [], alerts: [], tickets: [], events: [], groupName: '', syncedAt: null })
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())

  const model = useMemo(() => buildModel(data.lines, data.alerts, data.tickets, data.events, filters), [data, filters])

  // Latest state for map event handlers (they are registered once)
  const st = useRef({ model, filters, layers, opacity, highlight, terrain, globe, selected })
  st.current = { model, filters, layers, opacity, highlight, terrain, globe, selected }

  // ---------- backend data ----------
  const load = useCallback(async () => {
    try {
      const [lines, alerts, tickets, events, summary] = await Promise.all([
        api.getLines(), api.getAlerts(), api.getTickets().catch(() => []), api.getDemoEvents().catch(() => []), api.getSummary(),
      ])
      setData({ lines, alerts, tickets: tickets as Ticket[], events, groupName: summary.group_name ?? summary.group, syncedAt: new Date() })
      setLoadErr(null)
    } catch (e) {
      setLoadErr(e instanceof ApiError ? `الخادم ردّ ${e.status}` : 'تعذّر الوصول إلى الخادم')
    }
  }, [])

  useEffect(() => {
    load()
    const id = window.setInterval(() => { if (!document.hidden) load() }, POLL_MS)
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => { window.clearInterval(id); window.clearInterval(tick) }
  }, [load])

  useEffect(() => {
    document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'
    document.title = 'حيّاك — الذكاء الجغرافي · HAYYAK Geo Intelligence'
  }, [])

  // ---------- camera ----------
  const fly = useCallback((opts: maplibregl.FlyToOptions) => {
    mapRef.current?.flyTo({ duration: 2200, curve: 1.5, ...opts, essential: false })
  }, [])

  const fitCampaign = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    const b = new maplibregl.LngLatBounds()
    FACILITIES.forEach((f) => b.extend(f.at))
    map.fitBounds(b, { padding: { top: 90, bottom: 90, left: 60, right: window.innerWidth > 760 ? 360 : 40 }, pitch: 30, bearing: 0, duration: 2200, essential: false })
  }, [])

  const goPreset = useCallback((p: Preset) => {
    const map = mapRef.current
    if (!map) return
    if (p.id === 'campaign') return fitCampaign()
    if (p.bounds) {
      map.fitBounds(p.bounds, { padding: 60, pitch: p.pitch ?? 0, bearing: p.bearing ?? 0, duration: 2400, essential: false })
      return
    }
    fly({ center: p.center, zoom: p.zoom, pitch: p.pitch ?? 0, bearing: p.bearing ?? 0 })
  }, [fly, fitCampaign])

  const focusTarget = useCallback((target: string) => {
    const preset = PRESETS.find((p) => p.id === target)
    if (preset) return goPreset(preset)
    const f = facilityById(target)
    if (f) return fly({ center: f.at, zoom: 15.2, pitch: 55, bearing: -15 })
    const place = REAL_PLACES.find((p) => p.id === target)
    if (place) fly({ center: place.at, zoom: place.kind === 'airport' ? 12.5 : 14, pitch: 45 })
  }, [fly, goPreset])

  // ---------- operational layers on the map ----------
  const pushOps = useCallback(() => {
    const map = mapRef.current
    // Not isStyleLoaded(): it stays false while any tile is loading, which would drop live updates
    if (!map || !map.style || !map.getLayer('hy-areas-fill')) return
    const { model: m, filters: f, layers: L, opacity: o } = st.current
    const facFeatures = FACILITIES.map((x) => {
      const s = m.byFacility.get(x.id)!
      return { type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: x.at },
        properties: { id: x.id, total: s.total, attention: s.attention, match: matchCount(s, f.kind), tickets: s.tickets } }
    })
    ;(map.getSource('hy-areas') as GeoJSONSource).setData({ type: 'FeatureCollection', features: FACILITIES.map((x) => {
      const s = m.byFacility.get(x.id)!
      const visible = s.total - s.hidden
      return { type: 'Feature' as const, geometry: { type: 'Polygon' as const, coordinates: [circle(x.at, x.kind === 'arrival' ? 350 : 450)] },
        properties: { id: x.id, ratio: visible ? s.attention / visible : 0 } }
    }) })
    ;(map.getSource('hy-density') as GeoJSONSource).setData({ type: 'FeatureCollection', features: facFeatures.filter((x) => x.properties.match > 0) })
    const vis = (on: boolean) => (on ? 'visible' : 'none')
    map.setLayoutProperty('hy-areas-fill', 'visibility', vis(L.areas))
    map.setLayoutProperty('hy-areas-line', 'visibility', vis(L.areas))
    map.setLayoutProperty('hy-density', 'visibility', vis(L.density))
    map.setPaintProperty('hy-areas-fill', 'fill-opacity', o.areas)
    map.setPaintProperty('hy-density', 'heatmap-opacity', o.density)
  }, [])

  const ensureOps = useCallback((map: MLMap) => {
    const empty = { type: 'FeatureCollection' as const, features: [] }
    const beforeId = map.getStyle().layers.find((l) => l.type === 'symbol')?.id
    if (!map.getSource('hy-areas')) map.addSource('hy-areas', { type: 'geojson', data: empty })
    if (!map.getSource('hy-density')) map.addSource('hy-density', { type: 'geojson', data: empty })
    if (!map.getLayer('hy-areas-fill')) {
      map.addLayer({ id: 'hy-areas-fill', type: 'fill', source: 'hy-areas',
        paint: { 'fill-color': ['interpolate', ['linear'], ['get', 'ratio'], 0, '#2f8f5b', 0.05, '#c8a13b', 0.2, '#c2552c'], 'fill-opacity': 0.35 } }, beforeId)
      map.addLayer({ id: 'hy-areas-line', type: 'line', source: 'hy-areas',
        paint: { 'line-color': '#f6eed8', 'line-width': 1.5, 'line-dasharray': [2, 2], 'line-opacity': 0.85 } }, beforeId)
      map.addLayer({ id: 'hy-density', type: 'heatmap', source: 'hy-density', maxzoom: 16,
        paint: {
          'heatmap-weight': ['interpolate', ['linear'], ['get', 'match'], 0, 0, 10, 1],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 14, 2],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 4, 18, 10, 40, 15, 90],
          'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', 0.2, 'rgba(200,161,59,0.35)', 0.6, 'rgba(214,120,40,0.6)', 1, 'rgba(179,38,30,0.8)'],
          'heatmap-opacity': 0.7,
        } }, beforeId)
    }
  }, [])

  const applyTerrain = useCallback((map: MLMap) => {
    const { terrain: t, globe: g } = st.current
    try { map.setProjection({ type: g ? 'globe' : 'mercator' }) } catch { /* projection optional */ }
    try { map.setTerrain(t && map.getSource('hy-dem') ? { source: 'hy-dem', exaggeration: 1.5 } : null) } catch { /* terrain optional */ }
  }, [])

  // ---------- DOM markers: rich, accessible, few (facilities, clusters, landmarks, assistance points) ----------
  const syncMarkers = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    const { model: m, filters: f, layers: L, highlight: hl, selected: sel } = st.current
    const seen = new Set<string>()
    if (L.facilities) {
      // Screen-space clustering of the few campaign facilities: merge any closer than 72 px at this zoom
      const pts = FACILITIES.map((x) => ({ f: x, p: map.project(x.at) }))
      const groups: (typeof pts)[] = []
      for (const pt of pts) {
        const g = groups.find((gr) => Math.hypot(gr[0].p.x - pt.p.x, gr[0].p.y - pt.p.y) < 72)
        if (g) g.push(pt); else groups.push([pt])
      }
      for (const gr of groups) {
        const cluster = gr.length > 1
        const key = cluster ? `c:${gr.map((x) => x.f.id).sort().join('+')}` : `f:${gr[0].f.id}`
        seen.add(key)
        const coords: [number, number] = cluster
          ? [gr.reduce((a, x) => a + x.f.at[0], 0) / gr.length, gr.reduce((a, x) => a + x.f.at[1], 0) / gr.length]
          : gr[0].f.at
        let entry = markers.current.get(key)
        if (!entry) {
          const el = document.createElement('button')
          el.type = 'button'
          entry = { m: new maplibregl.Marker({ element: el, anchor: cluster ? 'center' : 'bottom' }).setLngLat(coords).addTo(map), el }
          markers.current.set(key, entry)
        }
        const el = entry.el
        if (cluster) {
          const ss = gr.map((x) => m.byFacility.get(x.f.id)!)
          const total = ss.reduce((a, x) => a + x.total, 0), att = ss.reduce((a, x) => a + x.attention, 0)
          const dim = hl.size > 0 && !gr.some((x) => hl.has(x.f.id))
          setCls(el, `gm gm-cluster${att ? ' is-att' : ''}${dim ? ' is-dim' : ''}${gr.some((x) => hl.has(x.f.id)) ? ' is-hl' : ''}`)
          el.setAttribute('aria-label', `${gr.length} منشآت، ${total} خطاً، ${att} يحتاج مساعدة. اضغط للتكبير`)
          el.innerHTML = `<b>${gr.length}</b><span>منشآت · ${total} خط</span>${att ? `<i class="gm-badge">${svg('bell', 12)}${att}</i>` : ''}`
          el.onclick = (ev) => {
            ev.stopPropagation()
            const b = new maplibregl.LngLatBounds()
            gr.forEach((x) => b.extend(x.f.at))
            map.fitBounds(b, { padding: 140, maxZoom: 16, duration: reducedMotion() ? 0 : 1200 })
          }
        } else {
          const fac = gr[0].f
          const s = m.byFacility.get(fac.id)!
          const match = matchCount(s, f.kind)
          const dim = (f.kind !== 'all' && match === 0) || (hl.size > 0 && !hl.has(fac.id))
          setCls(el, `gm gm-fac gm-${fac.kind}${s.attention ? ' is-att' : ''}${hl.has(fac.id) ? ' is-hl' : ''}${dim ? ' is-dim' : ''}${sel === fac.id ? ' is-sel' : ''}`)
          el.setAttribute('aria-label', `${fac.ar}: ${s.total} خطاً مخصصاً، ${s.attention} يحتاج مساعدة، ${s.tickets} حالة دعم`)
          el.innerHTML =
            `<span class="gm-label"><b>${esc(fac.ar)}</b><small>${s.total} خط · ${s.attention ? `${s.attention} تحتاج مساعدة` : 'تعمل'}${s.tickets ? ` · ${s.tickets} حالة` : ''}</small></span>` +
            `<span class="gm-pin">${svg(fac.kind === 'arrival' ? 'plane' : 'desk', 18)}` +
            (s.attention ? `<i class="gm-badge" title="تحتاج مساعدة">${svg('bell', 11)}${s.attention}</i>` : `<i class="gm-badge gm-ok" title="كل الخطوط الظاهرة تعمل">${svg('check', 11)}</i>`) +
            (L.resolved && s.resolved ? `<i class="gm-res" title="حُلّ مؤخراً">${svg('check', 10)}${s.resolved}</i>` : '') +
            `</span><span class="gm-stem"></span>`
          el.onclick = (ev) => { ev.stopPropagation(); setSelected(fac.id) }
        }
      }
    }
    for (const [key, entry] of markers.current) {
      if (!seen.has(key)) { entry.m.remove(); markers.current.delete(key) }
    }
    for (const sm of staticMarkers.current) sm.el.style.display = L[sm.layer] ? '' : 'none'
  }, [])

  // ---------- create the map once ----------
  useEffect(() => {
    if (!webgl || !boxRef.current) return
    let cancelled = false
    let map: MLMap | null = null
    ensureRtlPlugin()
    buildStyle('hybrid', { labels: true, hillshade: false }).catch(() => buildStyle('satellite', { labels: false, hillshade: false })).then((style) => {
      if (cancelled || !boxRef.current) return
      try {
        map = new maplibregl.Map({
          container: boxRef.current, style, center: LITE ? [39.836, 21.414] : [44.6, 23.4], zoom: LITE ? 12.6 : 3.2, pitch: 0, maxPitch: 80,
          attributionControl: { compact: true }, dragRotate: true, touchPitch: true, cooperativeGestures: false,
          ...(LITE ? { pixelRatio: 1, fadeDuration: 0, maxTileCacheSize: 60 } : {}),
        })
      } catch (e) {
        setMapError('تعذّر تشغيل محرك الخريطة على هذا الجهاز. القائمة تعمل.'); setListView(true); return
      }
      mapRef.current = map
      if (import.meta.env.DEV) (window as unknown as { __geoMap?: MLMap }).__geoMap = map
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true, showZoom: true }), 'top-left')
      map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')

      // Real places and demo assistance points (static, few)
      for (const p of REAL_PLACES) {
        const el = document.createElement('div')
        el.className = `gm gm-land gm-${p.kind}`
        el.setAttribute('role', 'img')
        el.setAttribute('aria-label', `${p.ar} (${p.en})`)
        el.innerHTML = `<span class="gm-dot">${svg(p.kind === 'airport' ? 'plane' : 'pin', 13)}</span><span class="gm-label"><b>${esc(p.ar)}</b><small lang="en" dir="ltr">${esc(p.en)}</small></span>`
        staticMarkers.current.push({ layer: 'landmarks', el, m: new maplibregl.Marker({ element: el, anchor: 'left' }).setLngLat(p.at).addTo(map) })
      }
      for (const a of ASSIST_POINTS) {
        const el = document.createElement('div')
        el.className = 'gm gm-assist'
        el.setAttribute('role', 'img')
        el.setAttribute('aria-label', `${a.ar}، موقع تجريبي`)
        el.innerHTML = `<span class="gm-dot">${svg('help', 13)}</span><span class="gm-label"><b>${esc(a.ar)}</b><small>موقع تجريبي</small></span>`
        staticMarkers.current.push({ layer: 'assist', el, m: new maplibregl.Marker({ element: el, anchor: 'left' }).setLngLat(a.at).addTo(map) })
      }

      map.on('style.load', () => { if (!map) return; ensureOps(map); applyTerrain(map); pushOps(); syncMarkers() })
      let raf = 0
      map.on('zoom', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(syncMarkers) })
      map.on('moveend', syncMarkers)
      map.on('zoom', () => { const z = map!.getZoom(); setZoom((old) => (Math.floor(old) === Math.floor(z) ? old : z)) })
      let satErrors = 0
      map.on('error', (e) => {
        const src = (e as unknown as { sourceId?: string }).sourceId
        if (src === 'hy-sat' && ++satErrors === 6) setNotice('الصور الفضائية لا تصل الآن. بدّل إلى «شوارع» أو «داكنة»؛ طبقات الحملة تعمل.')
      })
      map.on('webglcontextlost', () => setNotice('توقّف عرض الخريطة مؤقتاً (WebGL). القائمة والبيانات تعمل.'))
      map.on('webglcontextrestored', () => setNotice(null))
      // Opening shot: Saudi Arabia on the globe, then down to the campaign in Makkah. Started on a timer, not on a load
      // event (those wait for far-out tiles and can fire late on a phone). Any drag or scroll interrupts it.
      if (!LITE) {
        window.setTimeout(() => {
          if (cancelled || !map) return
          if (reducedMotion()) { fitCampaign(); return }
          map.flyTo({ center: [39.836, 21.414], zoom: 13.2, pitch: 55, bearing: -20, duration: 7000, curve: 1.6, essential: false })
        }, 900)
      }
    }).catch(() => { setMapError('تعذّر تحميل نمط الخريطة. القائمة تعمل.'); setListView(true) })

    const ro = new ResizeObserver(() => mapRef.current?.resize())
    ro.observe(boxRef.current)
    return () => {
      cancelled = true
      ro.disconnect()
      markers.current.forEach((x) => x.m.remove()); markers.current.clear()
      staticMarkers.current.forEach((x) => x.m.remove()); staticMarkers.current = []
      map?.remove(); mapRef.current = null
    }
  }, [webgl, ensureOps, applyTerrain, pushOps, syncMarkers, fitCampaign])

  // Data, filters and layer changes update sources in place: the camera never moves
  useEffect(() => { pushOps(); syncMarkers() }, [model, filters, layers, opacity, highlight, selected, pushOps, syncMarkers])

  // Basemap change: new style, same camera; the ops layers are re-added on style.load
  const firstStyle = useRef(true)
  useEffect(() => {
    if (firstStyle.current) { firstStyle.current = false; return }
    const map = mapRef.current
    if (!map) return
    setNotice(null)
    buildStyle(basemap, { labels: true, hillshade: terrain }).then((s) => map.setStyle(s, { diff: false }))
      .catch(() => setNotice('تعذّر تحميل هذه الخريطة الأساسية من مزوّدها. جرّب نمطاً آخر.'))
  }, [basemap, terrain])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.style) return
    applyTerrain(map)
    if (terrain && map.getPitch() < 40) map.easeTo({ pitch: 60, duration: reducedMotion() ? 0 : 900 })
    if (!terrain && map.getPitch() > 0) map.easeTo({ pitch: 0, duration: reducedMotion() ? 0 : 700 })
  }, [terrain, globe, applyTerrain])

  // Selecting a facility focuses the camera on it (and leaves room for the panel)
  useEffect(() => {
    const f = selected ? facilityById(selected) : null
    if (!f || !mapRef.current) return
    const wide = window.innerWidth > 760
    mapRef.current.flyTo({ center: f.at, zoom: Math.max(mapRef.current.getZoom(), 14.6), pitch: 50, duration: 1800, essential: false,
      padding: wide ? { right: 400, left: 0, top: 0, bottom: 0 } : { bottom: window.innerHeight * 0.5, top: 0, left: 0, right: 0 } })
  }, [selected])

  // ---------- fullscreen ----------
  const toggleFull = () => {
    const el = rootRef.current
    if (!el) return
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return }
    if (el.requestFullscreen) el.requestFullscreen().catch(() => setFull((v) => !v))
    else setFull((v) => !v) // iPhone Safari has no element fullscreen: fill the viewport instead
  }
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  useEffect(() => { window.setTimeout(() => mapRef.current?.resize(), 50) }, [full, panel, selected, listView])

  // ---------- agent ----------
  const [turns, setTurns] = useState<Turn[]>([])
  const [ask, setAsk] = useState('')
  const [busy, setBusy] = useState(false)
  const turnId = useRef(0)

  const runCommand = useCallback((c: GeoCommand) => {
    switch (c.type) {
      case 'focus_location': focusTarget(c.target); break
      case 'fit_campaign_bounds': fitCampaign(); break
      case 'set_provider_filter': setFilters((f) => ({ ...f, provider: c.provider })); break
      case 'set_connectivity_filter': setFilters((f) => ({ ...f, kind: c.kind })); break
      case 'toggle_operational_layer': setLayers((l) => ({ ...l, [c.layer]: c.on })); break
      case 'highlight_facilities': setHighlight(new Set(c.ids)); break
      case 'open_location_details': setSelected(c.facility); break
      case 'clear_highlight': setHighlight(new Set()); break
    }
  }, [focusTarget, fitCampaign])

  const askAgent = async (text: string) => {
    const q = text.trim()
    if (!q || busy) return
    setBusy(true); setAsk('')
    const id = ++turnId.current
    const steps: Step[] = [
      { label: 'استرجاع سجلات خطوط الحملة', detail: 'GET /host/groups/alnoor/lines', state: 'pending' },
      { label: 'استرجاع التنبيهات النشطة', detail: 'GET /host/groups/alnoor/alerts', state: 'pending' },
      { label: 'استرجاع حالات الدعم', detail: 'GET /host/tickets', state: 'pending' },
      { label: 'استرجاع أحداث المشغّل', detail: 'GET /demo/events', state: 'pending' },
      { label: 'فهم الطلب', detail: 'قواعد في المتصفح', state: 'pending' },
      { label: 'تحديد الخطوط التي تحتاج مساعدة وتوزيع المشغّلين', detail: 'حساب من السجلات المسترجعة', state: 'pending' },
      { label: 'التحقق من أوامر الخريطة', detail: 'قائمة أوامر مسموحة', state: 'pending' },
      { label: 'تحديث الخريطة', detail: '', state: 'pending' },
    ]
    const update = (patch: Partial<Turn>) => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch, steps: [...(patch.steps ?? t.steps)] } : t)))
    setTurns((ts) => [...ts.slice(-5), { id, text: q, steps: steps.map((s) => ({ ...s })) }])
    const set = (i: number, s: Partial<Step>) => { steps[i] = { ...steps[i], ...s }; update({ steps }) }
    const timed = async <T,>(i: number, fn: () => Promise<T>): Promise<T> => {
      set(i, { state: 'active' })
      const t0 = performance.now()
      try { const v = await fn(); set(i, { state: 'done', ms: Math.round(performance.now() - t0) }); return v }
      catch (e) { set(i, { state: 'failed', ms: Math.round(performance.now() - t0) }); throw e }
    }
    try {
      const [lines, alerts, tickets, events] = await Promise.all([
        timed(0, () => api.getLines()), timed(1, () => api.getAlerts()), timed(2, () => api.getTickets()), timed(3, () => api.getDemoEvents()),
      ])
      setData((d) => ({ ...d, lines, alerts, tickets: tickets as Ticket[], events, syncedAt: new Date() }))
      const plan = understand(q)
      set(4, { state: 'done', detail: `قواعد في المتصفح · ${plan.intent}${plan.cities.length ? ` · ${plan.cities.join('+')}` : ''}${plan.provider ? ` · ${plan.provider}` : ''}${plan.kind ? ` · ${plan.kind}` : ''}` })
      const m = buildModel(lines, alerts, tickets as Ticket[], events, { provider: plan.provider ?? st.current.filters.provider, kind: plan.kind ?? 'attention' })
      const ans = respond(plan, m, st.current.selected)
      set(5, { state: 'done', detail: `${m.all.total} خطاً · ${m.all.attention} تحتاج مساعدة · ${m.all.tickets} حالة دعم` })
      const ok = ans.commands.filter(validate)
      const rejected = ans.commands.length - ok.length
      set(6, { state: rejected ? 'failed' : 'done', detail: `${ok.length} مقبول${rejected ? ` · ${rejected} مرفوض` : ''}` })
      ok.forEach(runCommand)
      set(7, { state: 'done', detail: ok.map(describe).join(' · ') })
      update({ answer: ans.text, commands: ok.map(describe), rejected })
    } catch {
      steps.forEach((s, i) => { if (s.state === 'pending') set(i, { state: 'failed' }) })
      update({ answer: 'تعذّر استرجاع السجلات من الخادم، فلن أعرض أرقاماً. حاول مرة أخرى.' })
    } finally {
      setBusy(false)
    }
  }

  // ---------- search ----------
  const [query, setQuery] = useState('')
  const options = useMemo(() => [
    ...PRESETS.map((p) => ({ id: p.id, ar: p.ar, en: p.en, kind: 'منطقة' })),
    ...FACILITIES.map((f) => ({ id: f.id, ar: f.ar, en: f.en, kind: 'منشأة تجريبية' })),
    ...GROUPS.map((g) => ({ id: g.facility, ar: `${g.ar} · ${facilityById(g.facility)!.ar}`, en: g.en, kind: 'مجموعة' })),
    ...REAL_PLACES.map((p) => ({ id: p.id, ar: p.ar, en: p.en, kind: 'معلم' })),
  ], [])
  const results = query.trim() ? options.filter((o) => (o.ar + ' ' + o.en).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 7) : []
  const pick = (id: string) => { setQuery(''); if (facilityById(id)) setSelected(id); else focusTarget(id) }

  const stale = data.syncedAt ? now - data.syncedAt.getTime() > STALE_MS : true
  const sel = selected ? facilityById(selected) : null
  const zoomCls = zoom < 7 ? 'z-far' : zoom < 11 ? 'z-mid' : 'z-near'

  return (
    <div ref={rootRef} className={`geo ${zoomCls}${full ? ' geo-full' : ''}`} dir="rtl" lang="ar">
      <aside className="geo-rail" aria-label="التنقل">
        <a className="geo-brand" href="#/"><span className="geo-brand-ar">حيّاك</span><span className="geo-brand-en" lang="en" dir="ltr">HAYYAK</span></a>
        <nav>
          <a href="#/ops">{svgEl('host')}<span>نظرة عامة</span></a>
          <a href="#/geo" aria-current="page">{svgEl('pin')}<span>خريطة الحملة</span></a>
          <a href="#/ops/visitors">{svgEl('signal')}<span>المجموعات والخطوط</span></a>
          <a href="#/ops/cases">{svgEl('help')}<span>حالات الدعم</span>{model.all.tickets > 0 && <b>{model.all.tickets}</b>}</a>
          <a href="#/ops/alerts">{svgEl('bell')}<span>الموافقات والتنبيهات</span>{model.all.attention > 0 && <b>{model.all.attention}</b>}</a>
          <a href="#/ops/analytics">{svgEl('wallet')}<span>التحليلات</span></a>
        </nav>
        <div className="geo-rail-art" aria-hidden />
      </aside>
      <div className="geo-col">
      <header className="geo-top">
        <div className="geo-title">
          <h1>ذكاء الحملات</h1>
          <p>تشغيل اتصال حملات الحج والعمرة لحظةً بلحظة</p>
        </div>
        <div className="geo-search">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث عن منشأة أو مجموعة أو مكان"
            aria-label="بحث في المواقع" onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) pick(results[0].id) }} />
          {results.length > 0 && (
            <ul className="geo-results" role="listbox">
              {results.map((r, i) => (
                <li key={r.id + i}><button type="button" onClick={() => pick(r.id)}><b>{r.ar}</b><small>{r.kind} · <span lang="en" dir="ltr">{r.en}</span></small></button></li>
              ))}
            </ul>
          )}
        </div>
        <div className="geo-logos" aria-label="مشغّلو خطوط الحملة (بيانات محاكاة)">
          {(['stc', 'mobily', 'zain', 'virgin'] as const).map((id) => <ProviderMark key={id} id={id} size={18} />)}
        </div>
        <span className="geo-user">{svgEl('guardian')}<span>عمليات الحملة</span></span>
      </header>

      <div className="geo-body">
        {!listView && <div ref={boxRef} className="geo-map" aria-label="خريطة الحملة التفاعلية" />}
        {listView && <ListView model={model} onOpen={setSelected} reason={mapError ?? (!webgl ? 'هذا الجهاز لا يدعم WebGL، فهذه قائمة بالمواقع نفسها.' : null)} />}

        {/* Summary over the map */}
        <section className="geo-summary" aria-live="polite">
          <div className="geo-stat"><span className="geo-stat-ico">{svgEl('host')}</span><span><b>{model.all.total}</b><small>خط مخصص</small></span></div>
          <div className="geo-stat t-ok"><span className="geo-stat-ico">{svgEl('check')}</span><span><b>{model.all.ok}</b><small>يعمل ({model.all.total - model.all.hidden ? Math.round((100 * model.all.ok) / (model.all.total - model.all.hidden)) : 0}% من المرئي)</small></span></div>
          <div className="geo-stat t-warn"><span className="geo-stat-ico">{svgEl('bell')}</span><span><b>{model.all.attention}</b><small>تحتاج مساعدة</small></span></div>
          <span className={`geo-sync${stale ? ' is-stale' : ''}${loadErr ? ' is-err' : ''}`}>
            {loadErr ? loadErr : data.syncedAt ? `آخر مزامنة ${clock(data.syncedAt)}${stale ? ' · قديمة' : ''}` : 'جارٍ التحميل…'}
            {USE_MOCK && ' · بيانات محلية'}
          </span>
        </section>

        <div className="geo-ctl" role="toolbar" aria-label="أدوات الخريطة">
          <button type="button" className={panel === 'layers' ? 'on' : ''} onClick={() => setPanel((p) => (p ? null : 'layers'))} aria-pressed={panel === 'layers'} title="الطبقات والمرشحات" aria-label="الطبقات والمرشحات">{svgEl('menu')}</button>
          <button type="button" className={listView ? 'on' : ''} onClick={() => setListView((v) => !v)} aria-pressed={listView} title="قائمة" aria-label="عرض القائمة">{svgEl('desk')}</button>
          <button type="button" onClick={toggleFull} aria-pressed={full} title="ملء الشاشة" aria-label="ملء الشاشة">{svgEl('plus')}</button>
        </div>

        {notice && <div className="geo-notice" role="status">{notice}<button type="button" onClick={() => setNotice(null)} aria-label="إغلاق">×</button></div>}

        {/* Layer manager */}
        {panel === 'layers' && (
          <aside className="geo-layers is-open" aria-label="الطبقات">
            <button type="button" className="geo-layers-toggle" onClick={() => setPanel(null)} aria-expanded>
              {svgEl('menu')} الطبقات والمرشحات <span className="geo-x">×</span>
            </button>
            {panel === 'layers' && (
              <div className="geo-layers-body">
                <h3>انتقال سريع</h3>
                <div className="geo-seg">{PRESETS.map((p) => <button key={p.id} type="button" onClick={() => goPreset(p)} disabled={listView}>{p.ar}</button>)}</div>
                <h3>الخريطة الأساسية <small>جغرافيا حقيقية</small></h3>
                <div className="geo-seg" role="radiogroup">
                  {BASEMAPS.map((b) => (
                    <button key={b.id} type="button" role="radio" aria-checked={basemap === b.id} className={basemap === b.id ? 'on' : ''} onClick={() => setBasemap(b.id)} disabled={listView}>{b.ar}</button>
                  ))}
                </div>
                <div className="geo-row">
                  <label><input type="checkbox" checked={terrain} onChange={(e) => setTerrain(e.target.checked)} disabled={listView} /> تضاريس ثلاثية الأبعاد</label>
                  <label><input type="checkbox" checked={globe} onChange={(e) => setGlobe(e.target.checked)} disabled={listView} /> الكرة الأرضية</label>
                </div>
                {LITE && <p className="geo-src geo-lite">وضع خفيف لجهاز العرض: دون كرة أو تضاريس حتى لا يبطئ الوكيل المحلي. يمكن تفعيلهما يدوياً.</p>}
                <p className="geo-src">الصورة: {IMAGERY.name}، {IMAGERY.when}. ليست صورة حيّة.</p>

                <h3>طبقات حيّاك <small>بيانات الحملة</small></h3>
                {LAYER_INFO.map((l) => (
                  <div key={l.id} className="geo-layer">
                    <label><input type="checkbox" checked={layers[l.id]} onChange={(e) => setLayers((x) => ({ ...x, [l.id]: e.target.checked }))} /> {l.ar}</label>
                    <small>{l.hint}</small>
                    {l.opacity && layers[l.id] && (
                      <input type="range" min={0.1} max={1} step={0.05} value={opacity[l.id as 'areas' | 'density']} aria-label={`شفافية ${l.ar}`}
                        onChange={(e) => setOpacity((o) => ({ ...o, [l.id]: Number(e.target.value) }))} />
                    )}
                  </div>
                ))}
                <div className="geo-layer is-na"><label><input type="checkbox" disabled /> موافقات معلّقة</label><small>لا يوفّرها الخادم بعد لكل الخطوط (طُلبت من فريق الخادم)</small></div>

                <h3>حالة الاتصال</h3>
                <div className="geo-seg">
                  {(['all', 'attention', 'activation', 'low', 'suspended'] as Filters['kind'][]).map((k) => (
                    <button key={k} type="button" className={filters.kind === k ? 'on' : ''} onClick={() => setFilters((f) => ({ ...f, kind: k }))}>
                      {k === 'all' ? 'الكل' : k === 'attention' ? 'تحتاج مساعدة' : KIND_AR[k]}
                    </button>
                  ))}
                </div>
                <h3>المشغّل <small>شريحة كل مجموعة (إعداد تجريبي)</small></h3>
                <div className="geo-providers">
                  <button type="button" className={filters.provider === 'all' ? 'on' : ''} onClick={() => setFilters((f) => ({ ...f, provider: 'all' }))}>الكل</button>
                  {PROVIDERS.map((p) => {
                    const n = GROUPS.filter((g) => g.provider === p.id).reduce((a, g) => a + (g.to - g.from + 1), 0)
                    return (
                      <button key={p.id} type="button" className={`pv${filters.provider === p.id ? ' on' : ''}`} disabled={!n}
                        onClick={() => setFilters((f) => ({ ...f, provider: p.id }))} title={n ? `${n} خط` : 'لا خطوط لهذا المشغّل في الحملة'}>
                        <span className="pv-name" lang="en" dir="ltr">{p.name}</span><small>{n}</small>
                      </button>
                    )
                  })}
                </div>
                <p className="geo-src">أسماء المشغّلين فقط، دون شعارات. لا توجد شراكة ولا ربط حقيقي بأنظمتهم.</p>
              </div>
            )}
          </aside>
        )}

        {sel && <Details key={sel.id} fac={sel} model={model} groupName={data.groupName} syncedAt={data.syncedAt} stale={stale}
          onClose={() => setSelected(null)} onRefresh={load} />}

        {/* Agent */}
        <section className={`geo-agent${agentOpen ? ' is-open' : ''}`} aria-label="مساعد حيّاك الجغرافي">
          {agentOpen && (
            <div className="geo-agent-body">
              <button type="button" className="geo-agent-close" onClick={() => setAgentOpen(false)} aria-label="إخفاء المحادثة">×</button>
              <p className="geo-agent-note">مخطِّط بالقواعد على هذه الصفحة: يصدر أوامر خريطة من قائمة مسموحة فقط، وكل رقم من سجلات الخادم. لا يشحن ولا ينفّذ عمليات مالية.</p>
              <div className="geo-turns">
                {turns.length === 0 && (
                  <div className="geo-sugs">
                    {SUGGESTIONS.map((s) => <button key={s.ar} type="button" onClick={() => askAgent(s.ar)}>{s.ar}</button>)}
                  </div>
                )}
                {turns.map((t) => (
                  <article key={t.id} className="geo-turn">
                    <p className="geo-q">{t.text}</p>
                    <ol className="geo-steps">
                      {t.steps.map((s, i) => (
                        <li key={i} className={`st-${s.state}`}>
                          <span className="st-ico" aria-label={s.state}>{s.state === 'done' ? '✓' : s.state === 'failed' ? '!' : s.state === 'active' ? '…' : '·'}</span>
                          <span>{s.label}<small dir="ltr">{s.detail}{s.ms !== undefined ? ` · ${s.ms} ms` : ''}</small></span>
                        </li>
                      ))}
                    </ol>
                    {t.answer && <p className="geo-a">{t.answer}</p>}
                  </article>
                ))}
              </div>
            </div>
          )}
          <form className="geo-ask" onSubmit={(e) => { e.preventDefault(); setAgentOpen(true); askAgent(ask) }}>
            <button type="button" className="geo-ai" onClick={() => setAgentOpen((v) => !v)} aria-expanded={agentOpen}>
              <span className="geo-ai-ico">{svgEl('signal')}</span><span><b>HAYYAK AI</b><small>مساعد الحملة</small></span>
            </button>
            <input value={ask} onFocus={() => setAgentOpen(true)} onChange={(e) => setAsk(e.target.value)} placeholder="أظهر المجموعات في مكة التي تحتاج مساعدة" aria-label="سؤال للمساعد الجغرافي" />
            <button type="submit" className="geo-send" disabled={busy || !ask.trim()} aria-label="إرسال">{busy ? '…' : svgEl('arrow')}</button>
          </form>
        </section>

        {/* Operational timeline: recorded events only */}
        <Timeline events={data.events} lines={data.lines} onOpen={setSelected} />

        <p className="geo-privacy">مؤشرات الخريطة تمثّل منشآت الحملة المخصصة وسجلات الاتصال، وليست مواقع حيّة للأفراد. المنشآت والمجموعات والمشغّلون إعداد تجريبي.</p>
      </div>
      </div>
    </div>
  )
}

/** Arabic number agreement for "lines" */
const nLines = (n: number) => (n === 1 ? 'خط واحد' : n === 2 ? 'خطان' : n <= 10 ? `${n} خطوط` : `${n} خطاً`)

function svgEl(name: string) { return <Ico name={name} size={18} /> }


function HealthBar({ s }: { s: Stats }) {
  const parts: [keyof Stats, string, string][] = [['ok', 'يعمل', 'ok'], ['activation', 'بانتظار التفعيل', 'warn'], ['low', 'رصيد منخفض', 'low'], ['suspended', 'موقوف', 'bad'], ['hidden', 'دون موافقة', 'off']]
  const total = s.total || 1
  return (
    <div className="geo-health">
      <div className="bar" role="img" aria-label={parts.map(([k, l]) => `${l} ${s[k] as number}`).join('، ')}>
        {parts.map(([k, , c]) => (s[k] as number) > 0 && <span key={k} className={`b-${c}`} style={{ width: `${((s[k] as number) / total) * 100}%` }} />)}
      </div>
      <ul>{parts.map(([k, l, c]) => <li key={k}><i className={`b-${c}`} />{l} <b>{s[k] as number}</b></li>)}</ul>
    </div>
  )
}

const TOPUP_SAR = 30
function TopupButton({ msisdn, onDone }: { msisdn: string; onDone: (balance: number | null) => void }) {
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (!armed) return; const id = window.setTimeout(() => setArmed(false), 6000); return () => window.clearTimeout(id) }, [armed])
  const run = async () => {
    setBusy(true); setErr(null)
    try {
      const r = await api.hostTopup(msisdn, TOPUP_SAR)
      setArmed(false); onDone(typeof r.balance_sar === 'number' ? r.balance_sar : null)
    } catch (e) {
      const s = e instanceof ApiError ? e.status : 0
      setErr(s === 403 ? 'رفض الخادم: لا موافقة من الزائر' : s === 409 ? 'رفض الخادم: الخط غير مفعّل أو موقوف' : 'تعذّر الشحن')
    } finally { setBusy(false) }
  }
  if (!armed) return <span className="geo-act"><button type="button" onClick={() => setArmed(true)}>شحن {TOPUP_SAR} ريال</button>{err && <small className="err">{err}</small>}</span>
  return (
    <span className="geo-act">
      <button type="button" className="solid" disabled={busy} onClick={run}>{busy ? '…' : `تأكيد ${TOPUP_SAR} ريال`}</button>
      <button type="button" className="ghost" onClick={() => setArmed(false)}>إلغاء</button>
    </span>
  )
}

function Details({ fac, model, groupName, syncedAt, stale, onClose, onRefresh }: {
  fac: NonNullable<ReturnType<typeof facilityById>>; model: Model; groupName: string; syncedAt: Date | null; stale: boolean
  onClose: () => void; onRefresh: () => Promise<void> | void
}) {
  const s = model.byFacility.get(fac.id)!
  const groups = facilityGroups(fac.id)
  const [open, setOpen] = useState<string | null>(groups.find((g) => (model.byGroup.get(g.id)?.attention ?? 0) > 0)?.id ?? null)
  const [done, setDone] = useState<Record<string, string>>({})
  const alertsHere = model.alerts.filter((a) => groups.some((g) => model.linesByGroup.get(g.id)?.some((l) => l.msisdn === a.msisdn)))
  const insights: string[] = []
  if (s.attention) insights.push(`${nLines(s.attention)} من خطوط هذه المنشأة ${s.attention === 1 ? 'يحتاج' : 'تحتاج'} مساعدة.`)
  if (s.activation) insights.push(`${s.activation === 1 ? 'حالة تفعيل واحدة' : `${s.activation} حالات تفعيل`} لم تكتمل لدى المشغّل.`)
  if (s.low) insights.push(`${nLines(s.low)} برصيد منخفض: الشحن بعد تأكيدك، ويرفضه الخادم دون موافقة الزائر.`)
  if (s.suspended) insights.push(`${nLines(s.suspended)} موقوف من نظام المشغّل: يحتاج موظفاً، لا يُحل بالشحن.`)
  if (s.hidden) insights.push(`${nLines(s.hidden)} دون موافقة: لا تعرض الحملة حالتها.`)
  if (stale) insights.push('بيانات هذه المنشأة قديمة: لم تصل مزامنة منذ أكثر من 30 ثانية.')
  insights.push('هذه حالات حسابات خطوط، لا قياس للشبكة: لا نستنتج انقطاعاً في المكان من حالة الخط.')

  return (
    <aside className="geo-details" aria-label={`تفاصيل ${fac.ar}`}>
      <figure className="geo-photo">
        <img src={CITY_PHOTO[fac.city].src} alt="" loading="lazy" />
        <figcaption>{CITY_PHOTO[fac.city].credit}</figcaption>
      </figure>
      <header>
        <div>
          <span className="tag">منشأة تجريبية</span>
          <h2>{fac.ar}</h2>
          <p>{groupName || 'حملة النور للعمرة'} · {fac.area_ar}</p>
        </div>
        <button type="button" className="x" onClick={onClose} aria-label="إغلاق التفاصيل">×</button>
      </header>
      <div className="geo-details-body">
        <div className="geo-kpis">
          <span><b>{groups.length}</b>مجموعات</span><span><b>{s.total}</b>خط مخصص</span>
          <span className={s.attention ? 't-warn' : ''}><b>{s.attention}</b>تحتاج مساعدة</span><span className={s.tickets ? 't-bad' : ''}><b>{s.tickets}</b>حالة دعم</span>
        </div>
        <HealthBar s={s} />
        <h3>المشغّلون <small>شريحة كل مجموعة · إعداد تجريبي</small></h3>
        <div className="geo-pv-dist">
          {(Object.entries(s.providers) as [ProviderId, number][]).map(([p, n]) => (
            <span key={p}><b lang="en" dir="ltr">{providerName(p)}</b> {n} <i style={{ width: `${(n / (s.total || 1)) * 100}%` }} /></span>
          ))}
        </div>
        <h3>رؤى حيّاك</h3>
        <ul className="geo-insights">{insights.map((t) => <li key={t}>{t}</li>)}</ul>
        <h3>المجموعات المخصصة</h3>
        {groups.map((g) => {
          const gs = model.byGroup.get(g.id)!
          const att = (model.linesByGroup.get(g.id) ?? []).filter((l) => ['activation', 'low', 'suspended'].includes(kindOf(l)))
          return (
            <div key={g.id} className="geo-group">
              <button type="button" className="geo-group-head" onClick={() => setOpen((o) => (o === g.id ? null : g.id))} aria-expanded={open === g.id}>
                <b>{g.ar}</b><span lang="en" dir="ltr">{providerName(g.provider)}</span>
                <span>{gs.total} خط</span>{gs.attention > 0 ? <span className="t-warn">{gs.attention} تحتاج مساعدة</span> : <span className="t-ok">تعمل</span>}
              </button>
              {open === g.id && (
                <ul className="geo-cases">
                  {att.length === 0 && <li className="muted">لا حالات مفتوحة في هذه المجموعة.</li>}
                  {att.map((l) => {
                    const k = kindOf(l)
                    const alert = model.alerts.find((a) => a.msisdn === l.msisdn)
                    return (
                      <li key={l.id}>
                        <div><b>{l.visitor_name}</b> <span className={`k k-${k}`}>{KIND_AR[k]}</span>
                          {alert && <small>{alert.message_ar}</small>}
                        </div>
                        {k === 'low' && <TopupButton msisdn={l.msisdn} onDone={(bal) => {
                          setDone((d) => ({ ...d, [l.msisdn]: `${l.visitor_name}: شُحن ${TOPUP_SAR} ريال بتأكيد المشغّل (محاكى)${bal !== null ? `، الرصيد الآن ${bal} ريال` : ''}.` })); onRefresh()
                        }} />}
                        {k !== 'low' && <a className="geo-link" href="#/ops/cases">فتح الحالة</a>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        })}
        {Object.keys(done).length > 0 && <ul className="geo-done">{Object.entries(done).map(([k, t]) => <li key={k}>{svgEl('check')} {t}</li>)}</ul>}
        {alertsHere.length > 0 && <p className="muted">{alertsHere.length} تنبيه نشط من الخادم لهذه المنشأة.</p>}
        <p className="muted">آخر مزامنة: {syncedAt ? clock(syncedAt) : '—'} · المصدر: جلسة العرض على الخادم</p>
      </div>
    </aside>
  )
}

const EVENT_AR: Record<DemoEvent['type'], string> = { topup: 'شحن', activate: 'تفعيل', balance_zero: 'نفاد الرصيد', suspend: 'إيقاف' }
const SOURCE_AR: Record<string, string> = { agent: 'الوكيل', host: 'الحملة', operator: 'المشغّل', demo: 'محاكاة' }

function Timeline({ events, lines, onOpen }: { events: DemoEvent[]; lines: HostLine[]; onOpen: (fid: string) => void }) {
  const [open, setOpen] = useState(false)
  const rows = [...events].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 30)
  return (
    <section className={`geo-time${open ? ' is-open' : ''}`} aria-label="سجل العمليات">
      <button type="button" className="geo-time-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        سجل العمليات <small>{rows.length ? `${rows.length} حدثاً مسجلاً` : 'لا أحداث بعد'} · وقت البيانات لا وقت الصورة</small>
      </button>
      {open && (
        <ol>
          {rows.length === 0 && <li className="muted">لم يُسجَّل شحن أو تفعيل في هذه الجلسة بعد.</li>}
          {rows.map((e, i) => {
            const line = lines.find((l) => l.msisdn === e.msisdn)
            const g = line ? groupOf(line) : null
            const f = g ? facilityById(g.facility) : null
            return (
              <li key={i}>
                <button type="button" onClick={() => f && onOpen(f.id)} disabled={!f}>
                  <time>{clock(e.at)}</time> <b>{EVENT_AR[e.type]}</b> {g ? `${g.ar} · ${f!.ar}` : ''} <small>المصدر: {SOURCE_AR[e.source] ?? e.source}</small>
                </button>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

function ListView({ model, onOpen, reason }: { model: Model; onOpen: (fid: string) => void; reason: string | null }) {
  return (
    <div className="geo-list">
      {reason && <p className="geo-notice static">{reason}</p>}
      <table>
        <caption>منشآت الحملة والمجموعات المخصصة (بديل نصي للخريطة)</caption>
        <thead><tr><th>المنشأة</th><th>المجموعات</th><th>الخطوط</th><th>تحتاج مساعدة</th><th>حالات دعم</th><th>دون موافقة</th><th /></tr></thead>
        <tbody>
          {FACILITIES.map((f) => {
            const s = model.byFacility.get(f.id)!
            return (
              <tr key={f.id}>
                <th scope="row">{f.ar}<small>{f.area_ar}</small></th>
                <td>{facilityGroups(f.id).map((g) => g.ar).join('، ')}</td>
                <td>{s.total}</td><td>{s.attention}</td><td>{s.tickets}</td><td>{s.hidden}</td>
                <td><button type="button" onClick={() => onOpen(f.id)}>التفاصيل</button></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
