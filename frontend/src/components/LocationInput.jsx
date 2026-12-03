import { useEffect, useRef, useState } from 'react'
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
  const wrap = useRef(null)
  const typed = useRef(false)

  // Keep text in sync when the parent swaps / clears the value
  useEffect(() => {
    if (value) setText(value.name || shortPlace(value.address))
    else if (!typed.current) setText('') // don't wipe what the user is typing
  }, [value?.lat, value?.lng])

  useEffect(() => {
    const close = (e) => wrap.current && !wrap.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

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
    if (!open || !items.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setHl(h => Math.min(items.length - 1, h + 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setHl(h => Math.max(0, h - 1)) }
    if (e.key === 'Enter' && hl >= 0) { e.preventDefault(); pick(items[hl]) }
  }

  const showSaved = text.trim().length < 3 && saved.length > 0

  return (
    <div className="ac" ref={wrap}>
      <div className="input-icon">
        <Icon name={icon} size={18} />
        <input className="input" value={text} placeholder={placeholder} autoFocus={autoFocus} autoComplete="off"
          onFocus={() => setOpen(true)} onKeyDown={onKey}
          onChange={e => { typed.current = true; setText(e.target.value); setOpen(true); if (value) onChange(null) }} />
        <div className="input-action">
          {busy ? <span className="spinner" style={{ margin: 10, color: 'var(--text-3)' }} />
            : value ? <button type="button" className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => { onChange(null); setText(''); typed.current = false }} aria-label="Clear"><Icon name="x" size={16} /></button>
            : <button type="button" className="icon-btn" style={{ width: 34, height: 34 }} onClick={locate} title="Use my location" aria-label="Use my location"><Icon name="crosshair" size={17} /></button>}
        </div>
      </div>
      {open && (items.length > 0 || showSaved || text.trim().length < 3) && (
        <div className="ac-list">
          <button type="button" className="ac-item" onClick={locate}>
            <Icon name="crosshair" size={17} style={{ color: 'var(--primary)' }} />
            <div><div className="ac-main" style={{ color: 'var(--primary)' }}>Use my current location</div><div className="ac-sub">GPS · most accurate on mobile</div></div>
          </button>
          {showSaved && saved.map((s, i) => (
            <button type="button" key={`s${i}`} className="ac-item" onClick={() => pick({ ...s, name: s.label })}>
              <Icon name={s.label.toLowerCase() === 'home' ? 'home' : s.label.toLowerCase() === 'work' ? 'briefcase' : 'bookmark'} size={17} />
              <div className="grow"><div className="ac-main">{s.label}</div><div className="ac-sub truncate">{shortPlace(s.address)}</div></div>
            </button>
          ))}
          {items.map((p, i) => (
            <button type="button" key={`${p.lat},${p.lng}`} className={`ac-item ${i === hl ? 'hl' : ''}`} onClick={() => pick(p)}>
              <Icon name="pin" size={17} />
              <div className="grow"><div className="ac-main">{p.name}</div><div className="ac-sub">{p.address.split(',').slice(1, 4).join(',')}</div></div>
            </button>
          ))}
          {text.trim().length >= 3 && !busy && items.length === 0 && <div className="ac-item ac-sub">No places found — try a landmark or area name</div>}
        </div>
      )}
    </div>
  )
}
