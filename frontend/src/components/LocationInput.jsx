import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import Icon from './Icon'
import { searchPlaces, reverseGeocode, getCurrentPosition, shortPlace } from '../utils/helpers'

/**
 * Address autocomplete backed by OpenStreetMap, with "use my location" and saved places.
 * value: { address, lat, lng, city, name } | null
 */
export default function LocationInput({ value, onChange, placeholder, icon = 'pin', saved = [], autoFocus }) {
  const [text, setText] = useState(value ? (value.name || shortPlace(value.address)) : '')
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [hl, setHl] = useState(-1)
  const typed = useRef(false)

  // Keep text in sync when the parent swaps / clears the value
  useEffect(() => {
    if (value) setText(value.name || shortPlace(value.address))
    else if (!typed.current) setText('') // don't wipe what the user is typing
  }, [value?.lat, value?.lng])

  useEffect(() => {
    if (!typed.current) return
    const q = text.trim()
    if (q.length < 3) { setItems([]); return }
    const ctrl = new AbortController()
    setBusy(true)
    const t = setTimeout(() => {
      searchPlaces(q, ctrl.signal).then(r => { setItems(r); setHl(-1) }).catch(() => {}).finally(() => setBusy(false))
    }, 380)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [text])

  const pick = (p) => {
    typed.current = false
    onChange(p)
    setText(p.name || shortPlace(p.address))
    setOpen(false)
    setItems([])
  }

  const locate = async () => {
    setBusy(true)
    try {
      const { lat, lng } = await getCurrentPosition()
      const p = await reverseGeocode(lat, lng)
      pick({ ...p, name: p.name || 'Current location' })
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  const onKey = (e) => {
    if (e.key === 'Escape') return setOpen(false)
    if (!items.length) return
    if (e.key === 'Enter') e.preventDefault()
    if (e.key === 'ArrowDown') { e.preventDefault(); setHl(h => Math.min(items.length - 1, h + 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setHl(h => Math.max(0, h - 1)) }
    if (e.key === 'Enter' && hl >= 0) { e.preventDefault(); pick(items[hl]) }
  }

  const showSaved = text.trim().length < 3 && saved.length > 0
  const clear = () => { onChange(null); setText(''); setItems([]); typed.current = false }

  return (
    <>
      <button type="button" className="field-btn" onClick={() => setOpen(true)}>
        <Icon name={icon} size={17} />
        <span className={`grow truncate ${value ? '' : 'ph'}`}>{value ? (value.name || shortPlace(value.address)) : placeholder}</span>
      </button>
      {open && createPortal(
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="row" style={{ padding: '14px 14px 8px', gap: 6 }}>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Back"><Icon name="arrowLeft" /></button>
            <div className="input-icon grow">
              <Icon name={icon} size={18} />
              <input className="input" value={text} placeholder={placeholder} autoFocus={autoFocus !== false} autoComplete="off" onKeyDown={onKey}
                onChange={e => { typed.current = true; setText(e.target.value); if (value) onChange(null) }} />
              <div className="input-action">
                {busy ? <span className="spinner" style={{ margin: 10, color: 'var(--text-3)' }} />
                  : text && <button type="button" className="icon-btn" style={{ width: 34, height: 34 }} onClick={clear} aria-label="Clear"><Icon name="x" size={16} /></button>}
              </div>
            </div>
          </div>
          <div className="overlay-body">
            <button type="button" className="loc-row" onClick={locate}>
              <Icon name="crosshair" size={18} style={{ color: 'var(--primary)' }} />
              <span style={{ color: 'var(--primary-ink)', fontWeight: 600 }}>Use my current location</span>
            </button>
            {showSaved && saved.map((s, i) => (
              <button type="button" key={`s${i}`} className="loc-row" onClick={() => pick({ ...s, name: s.label })}>
                <Icon name={s.label.toLowerCase() === 'home' ? 'home' : s.label.toLowerCase() === 'work' ? 'briefcase' : 'clock'} size={18} />
                <div className="grow"><div className="bold">{s.label}</div><div className="tiny faint truncate">{shortPlace(s.address)}</div></div>
              </button>
            ))}
            {items.map((p, i) => (
              <button type="button" key={`${p.lat},${p.lng}`} className={`loc-row ${i === hl ? 'hl' : ''}`} onClick={() => pick(p)}>
                <Icon name="pin" size={18} />
                <div className="grow"><div>{p.name}</div><div className="tiny faint truncate">{p.address.split(',').slice(1, 4).join(',')}</div></div>
              </button>
            ))}
            {text.trim().length >= 3 && !busy && !value && items.length === 0 && <div className="small faint mt-8">No places found. Try a landmark or area name.</div>}
          </div>
        </div>, document.body)}
    </>
  )
}
