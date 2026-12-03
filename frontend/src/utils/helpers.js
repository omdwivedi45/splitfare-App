// Shared formatting, geo and media helpers.

export const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`

export const fmtDateTime = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
export const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
export const fmtTime = (d) => d ? new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'

export function fmtDay(d) {
  const date = new Date(d)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const that = new Date(date); that.setHours(0, 0, 0, 0)
  const diff = Math.round((that - today) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })
}

export function timeAgo(d) {
  const s = Math.floor((Date.now() - new Date(d)) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`
  return fmtDate(d)
}

export function countdown(d) {
  const ms = new Date(d) - Date.now()
  if (ms <= 0) return 'now'
  const m = Math.round(ms / 60000)
  if (m < 60) return `in ${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `in ${h}h ${m % 60}m`
  return `in ${Math.floor(h / 24)}d`
}

// <input type="datetime-local"> wants local time without timezone
export const toLocalInput = (date) => {
  const d = new Date(date)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

export const RIDE_STATUS = {
  posted: { label: 'Open', tone: 'primary' },
  matched: { label: 'Full', tone: 'warning' },
  in_progress: { label: 'On trip', tone: 'success' },
  completed: { label: 'Completed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
}
export const PAY_STATUS = {
  created: { label: 'Due', tone: 'warning' },
  pending_confirmation: { label: 'Awaiting confirm', tone: 'info' },
  paid: { label: 'Paid', tone: 'success' },
  failed: { label: 'Void', tone: 'neutral' },
  refunded: { label: 'Refunded', tone: 'accent' },
}
export const VEHICLE_ICON = { bike: '🏍️', car: '🚗', suv: '🚙', auto: '🛺' }

const PALETTE = ['#5046e5', '#8b5cf6', '#ff8a3d', '#12a150', '#0b8fd6', '#e5484d', '#d946ef', '#0d9488']
export const colorFor = (s = '') => PALETTE[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length]
export const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?'
export const firstName = (name = '') => name.trim().split(/\s+/)[0] || ''
export const shortPlace = (addr = '') => addr.split(',').slice(0, 2).join(',').trim()
// "Bhopal → Indore" for intercity, "MP Nagar → Airport" when both ends are in the same city
export const routeTitle = (r) => {
  if (!r?.origin || !r?.destination) return ''
  const a = r.origin.city, b = r.destination.city
  if (a && b && a.toLowerCase() !== b.toLowerCase()) return `${a} → ${b}`
  return `${r.origin.address?.split(',')[0] || a} → ${r.destination.address?.split(',')[0] || b}`
}

export const errMsg = (err, fallback = 'Something went wrong') =>
  err?.response?.data?.message || err?.response?.data?.errors?.[0]?.msg || (err?.code === 'ECONNABORTED' ? 'Server is taking too long. Try again.' : err?.message === 'Network Error' ? 'Cannot reach server. Check your connection.' : fallback)

// ── Geo (OpenStreetMap: free, no key) ──
const cityOf = (a = {}) => a.city || a.town || a.village || a.suburb || a.county || a.state_district || a.state || ''

export async function searchPlaces(q, signal) {
  if (!q || q.trim().length < 3) return []
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&countrycodes=in&q=${encodeURIComponent(q)}`
  const res = await fetch(url, { signal, headers: { 'Accept-Language': 'en' } })
  const data = await res.json()
  return data.map(item => ({
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon),
    address: item.display_name,
    name: item.name || item.display_name.split(',')[0],
    city: cityOf(item.address),
  }))
}

export async function reverseGeocode(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lng}`
  const res = await fetch(url, { headers: { 'Accept-Language': 'en' } })
  const d = await res.json()
  return { lat, lng, address: d.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`, name: d.name || d.display_name?.split(',')[0] || 'Current location', city: cityOf(d.address) }
}

export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Location not supported on this device'))
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      e => reject(new Error(e.code === 1 ? 'Location permission denied' : 'Could not get your location')),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    )
  })
}

export async function getRoute(a, b) {
  const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`
  const res = await fetch(url)
  const data = await res.json()
  if (data.code !== 'Ok') throw new Error('No route')
  const r = data.routes[0]
  return { geometry: r.geometry, km: r.distance / 1000, minutes: r.duration / 60 }
}

// Same formula as the server (backend/utils/geo.js)
const RATES = { bike: 8, car: 15, suv: 18, auto: 12 }
export function estimateFare(km, type = 'car', seats = 1) {
  const total = Math.round(km * (RATES[type] || 15) + 30)
  const perPerson = Math.round(total / (seats + 1))
  return { total, perPerson, savings: total - perPerson }
}

// ── Media ──
// Resize + compress an image file to a JPEG data URL (keeps uploads small).
export function compressImage(file, maxSize = 900, quality = 0.78) {
  return new Promise((resolve, reject) => {
    if (!file?.type?.startsWith('image/')) return reject(new Error('Please choose an image file'))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image'))
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
    document.body.appendChild(ta); ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  }
}

export async function shareLink({ title, text, url }) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return 'shared' } catch { return 'cancelled' }
  }
  await copyText(`${text}\n${url}`)
  return 'copied'
}

export function downloadCSV(filename, rows) {
  if (!rows.length) return
  const cols = Object.keys(rows[0])
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
