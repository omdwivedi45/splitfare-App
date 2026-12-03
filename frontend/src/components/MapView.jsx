import { useEffect, useRef } from 'react'
import { useTheme } from '../utils/ThemeContext'
import { getRoute } from '../utils/helpers'

// Standard OpenStreetMap tiles (free, no key). Dark mode is done with a CSS filter on the tile pane.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

const pin = (L, label, color) => L.divIcon({
  className: '', iconSize: [34, 34], iconAnchor: [17, 34],
  html: `<div class="sf-pin" style="background:${color}"><b>${label}</b></div>`,
})
const liveIcon = (L) => L.divIcon({ className: '', iconSize: [22, 22], iconAnchor: [11, 11], html: '<div class="sf-live"></div>' })

/**
 * Leaflet map with A→B route, optional live positions.
 * live: { [userId]: { lat, lng, name } }
 */
export default function MapView({ origin, destination, live = {}, height = 360, onRoute, center = [23.2599, 77.4126] }) {
  const el = useRef(null)
  const map = useRef(null)
  const tiles = useRef(null)
  const layers = useRef({ markers: [], route: null, live: {} })
  const { theme } = useTheme()
  const onRouteRef = useRef(onRoute)
  onRouteRef.current = onRoute

  useEffect(() => {
    const L = window.L
    if (!L || !el.current || map.current) return
    map.current = L.map(el.current, { zoomControl: false, attributionControl: true }).setView(center, 12)
    L.control.zoom({ position: 'bottomright' }).addTo(map.current)
    tiles.current = L.tileLayer(TILE_URL, { attribution: ATTR, maxZoom: 19 }).addTo(map.current)
    return () => { map.current?.remove(); map.current = null }
  }, [])

  useEffect(() => {
    const L = window.L
    const m = map.current
    if (!L || !m) return
    let cancelled = false
    layers.current.markers.forEach(x => m.removeLayer(x))
    layers.current.markers = []
    if (layers.current.route) { m.removeLayer(layers.current.route); layers.current.route = null }

    const css = getComputedStyle(document.documentElement)
    const primary = css.getPropertyValue('--primary').trim() || '#5046e5'
    const accent = css.getPropertyValue('--accent').trim() || '#ff8a3d'

    if (origin) layers.current.markers.push(L.marker([origin.lat, origin.lng], { icon: pin(L, 'A', primary) }).addTo(m))
    if (destination) layers.current.markers.push(L.marker([destination.lat, destination.lng], { icon: pin(L, 'B', accent) }).addTo(m))

    if (origin && destination) {
      m.fitBounds([[origin.lat, origin.lng], [destination.lat, destination.lng]], { padding: [50, 50] })
      getRoute(origin, destination).then(r => {
        if (cancelled || !map.current) return
        layers.current.route = L.geoJSON(r.geometry, { style: { color: primary, weight: 5, opacity: 0.85, lineCap: 'round' } }).addTo(m)
        m.fitBounds(layers.current.route.getBounds(), { padding: [50, 50] })
        onRouteRef.current?.(r)
      }).catch(() => onRouteRef.current?.(null))
    } else if (origin || destination) {
      const p = origin || destination
      m.setView([p.lat, p.lng], 14)
    }
    // Leaflet needs a nudge when its container changed size (e.g. in a grid on mobile)
    setTimeout(() => map.current?.invalidateSize(), 150)
    return () => { cancelled = true }
  }, [origin?.lat, origin?.lng, destination?.lat, destination?.lng])

  useEffect(() => {
    const L = window.L
    const m = map.current
    if (!L || !m) return
    const current = layers.current.live
    Object.keys(current).forEach(id => { if (!live[id]) { m.removeLayer(current[id]); delete current[id] } })
    Object.entries(live).forEach(([id, p]) => {
      if (current[id]) current[id].setLatLng([p.lat, p.lng])
      else current[id] = L.marker([p.lat, p.lng], { icon: liveIcon(L), zIndexOffset: 1000 }).addTo(m).bindTooltip(p.name || 'Live', { direction: 'top', offset: [0, -10] })
    })
  }, [live])

  return <div ref={el} className={`map ${theme === 'dark' ? 'map-dark' : ''}`} style={{ height }} />
}
