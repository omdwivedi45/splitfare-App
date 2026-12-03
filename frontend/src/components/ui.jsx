import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'
import { colorFor, initials, RIDE_STATUS, PAY_STATUS, compressImage } from '../utils/helpers'
import toast from 'react-hot-toast'

export function Avatar({ user, name, src, size = 40, ring = false }) {
  const n = name || user?.name || ''
  const img = src ?? user?.avatar
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: colorFor(n), boxShadow: ring ? '0 0 0 3px var(--surface), 0 0 0 5px var(--primary-ring)' : undefined }}>
      {img ? <img src={img} alt={n} /> : initials(n)}
    </div>
  )
}

export function Modal({ open, onClose, title, subtitle, children, width = 480 }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="backdrop" onMouseDown={e => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" style={{ maxWidth: width }} role="dialog" aria-modal="true">
        <button className="icon-btn modal-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        {title && <div className="modal-title">{title}</div>}
        {subtitle && <p className="muted small mb-16">{subtitle}</p>}
        {children}
      </div>
    </div>
  )
}

export function Empty({ icon = 'route', title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-ic"><Icon name={icon} size={28} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action && <div className="mt-8">{action}</div>}
    </div>
  )
}

export const Loader = () => <div className="page-loader"><span className="spinner spinner-lg" /></div>

export function Skeletons({ n = 3, h = 96 }) {
  return <div className="stack-sm">{Array.from({ length: n }).map((_, i) => <div key={i} className="skeleton" style={{ height: h }} />)}</div>
}

export function StatusPill({ status, kind = 'ride' }) {
  const meta = (kind === 'pay' ? PAY_STATUS : RIDE_STATUS)[status] || { label: status, tone: 'neutral' }
  return <span className={`pill pill-dot pill-${meta.tone}`}>{meta.label}</span>
}

export function Stars({ value = 0, size = 14, showValue = true, count }) {
  return (
    <span className="row" style={{ gap: 4, display: 'inline-flex', fontSize: size * 0.9, fontWeight: 700 }}>
      <Icon name="star" size={size} fill="#f5b301" style={{ color: '#f5b301' }} />
      {showValue && <span>{Number(value || 5).toFixed(1)}</span>}
      {count != null && <span className="faint" style={{ fontWeight: 500 }}>({count})</span>}
    </span>
  )
}

export function StarInput({ value, onChange, size = 30 }) {
  return (
    <div className="stars">
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" className={n <= value ? 'on' : ''} onClick={() => onChange(n)} aria-label={`${n} star`}>
          <Icon name="star" size={size} fill="currentColor" stroke={1.2} />
        </button>
      ))}
    </div>
  )
}

export function RouteLine({ origin, destination, compact = false }) {
  const main = (p) => p?.address?.split(',')[0] || p?.city || '—'
  const sub = (p) => p?.address?.split(',').slice(1, 3).join(',').trim()
  return (
    <div className="route">
      <div className="dot" /><div><div className="place">{main(origin)}</div>{!compact && <div className="place-sub truncate">{sub(origin)}</div>}</div>
      <div className="line" /><div />
      <div className="dot end" /><div><div className="place">{main(destination)}</div>{!compact && <div className="place-sub truncate">{sub(destination)}</div>}</div>
    </div>
  )
}

export function StatTile({ icon, label, value, tone = 'primary', className = '' }) {
  return (
    <div className={`card stat ${className}`}>
      <div className={`stat-icon tone-${tone}`}><Icon name={icon} size={20} /></div>
      <div className="stat-val">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

export function Switch({ checked, onChange }) {
  return <label className="switch"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} /><span /></label>
}

export function ImageUpload({ value, onChange, label = 'Upload image', maxSize = 1100 }) {
  const pick = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try { onChange(await compressImage(file, maxSize)) } catch (err) { toast.error(err.message) }
    e.target.value = ''
  }
  return (
    <label className="upload">
      {value ? <img src={value} alt="" /> : <Icon name="upload" size={26} />}
      <span className="bold">{value ? 'Tap to replace' : label}</span>
      <span className="tiny faint">JPG / PNG · auto-compressed</span>
      <input type="file" accept="image/*" onChange={pick} />
    </label>
  )
}

// The developer's signature — rendered once, at the end of the landing page.
export function Signature() {
  return (
    <div className="signature" aria-label="Omprakash Dwivedi, AI Developer">
      <div className="sig-name">Omprakash Dwivedi</div>
      <svg className="sig-swoosh" viewBox="0 0 240 24" aria-hidden="true">
        <path d="M6 16 C 60 6, 120 22, 176 10 S 228 8, 234 4" />
      </svg>
      <div className="sig-role">AI Developer</div>
    </div>
  )
}
