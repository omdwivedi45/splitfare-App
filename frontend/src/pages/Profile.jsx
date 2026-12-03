import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import { useTheme } from '../utils/ThemeContext'
import api from '../utils/api'
import Icon from '../components/Icon'
import LocationInput from '../components/LocationInput'
import { Avatar, ImageUpload, Stars } from '../components/ui'
import { inr, errMsg, compressImage, shortPlace, fmtDate } from '../utils/helpers'

const TABS = [
  { id: 'profile', label: 'Profile', icon: 'user' },
  { id: 'places', label: 'Saved places', icon: 'bookmark' },
  { id: 'verify', label: 'Verification', icon: 'shield' },
  { id: 'safety', label: 'Safety', icon: 'heart' },
  { id: 'settings', label: 'Settings', icon: 'lock' },
]

export default function Profile() {
  const { user, updateUser, logout } = useAuth()
  const { mode, setMode } = useTheme()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some(t => t.id === params.get('tab')) ? params.get('tab') : 'profile'
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: user.name || '', phone: user.phone || '', city: user.city || '', state: user.state || '',
    address: user.address || '', upiId: user.upiId || '', bio: user.bio || '',
  })
  const [ec, setEc] = useState({ name: '', phone: '', relation: '', ...(user.emergencyContact || {}) })
  const [places, setPlaces] = useState(user.savedPlaces || [])
  const [newPlace, setNewPlace] = useState({ label: 'Home', place: null })
  const [ver, setVer] = useState({ govIdType: 'aadhar', govIdNumber: '', govIdImage: '', selfieImage: '' })
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const set = k => e => setForm({ ...form, [k]: e.target.value })

  const save = async (payload, msg = 'Saved ✅') => {
    setSaving(true)
    try {
      const res = await api.put('/auth/update-profile', payload)
      updateUser(res.data.user)
      toast.success(msg)
      return true
    } catch (err) { toast.error(errMsg(err, 'Could not save')); return false } finally { setSaving(false) }
  }

  const changeAvatar = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try { await save({ avatar: await compressImage(file, 400, 0.82) }, 'Photo updated') } catch (err) { toast.error(err.message) }
    e.target.value = ''
  }

  const addPlace = async () => {
    if (!newPlace.place) return toast.error('Search and pick a place first')
    const label = newPlace.label.trim() || 'Saved'
    const next = [...places.filter(p => p.label.toLowerCase() !== label.toLowerCase()), { label, address: newPlace.place.address, lat: newPlace.place.lat, lng: newPlace.place.lng, city: newPlace.place.city }]
    if (await save({ savedPlaces: next }, `${label} saved`)) { setPlaces(next); setNewPlace({ label: '', place: null }) }
  }
  const removePlace = async (label) => {
    const next = places.filter(p => p.label !== label)
    if (await save({ savedPlaces: next }, 'Removed')) setPlaces(next)
  }

  const submitVerification = async (e) => {
    e.preventDefault()
    if (!ver.govIdImage) return toast.error('Upload a photo of your ID')
    setSaving(true)
    try {
      const res = await api.put('/auth/submit-verification', ver)
      updateUser(res.data.user)
      toast.success(res.data.message)
    } catch (err) { toast.error(errMsg(err)) } finally { setSaving(false) }
  }

  const changePw = async (e) => {
    e.preventDefault()
    if (pw.newPassword !== pw.confirm) return toast.error('New passwords do not match')
    setSaving(true)
    try {
      await api.post('/auth/change-password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword })
      toast.success('Password changed ✅')
      setPw({ currentPassword: '', newPassword: '', confirm: '' })
    } catch (err) { toast.error(errMsg(err)) } finally { setSaving(false) }
  }

  const verState = user.verificationStatus === 'approved' ? 'approved' : !user.govIdType ? 'none' : user.verificationStatus
  const completeness = [user.avatar, user.upiId, user.city, user.emergencyContact?.phone, user.govIdType || user.verificationStatus === 'approved', user.bio].filter(Boolean).length
  const pct = Math.round((completeness / 6) * 100)

  return (
    <div className="content narrow" style={{ padding: 0 }}>
      {/* Header card */}
      <div className="card card-pad mb-24 rise" style={{ background: 'var(--grad-soft)' }}>
        <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
          <label style={{ position: 'relative', cursor: 'pointer' }} title="Change photo">
            <Avatar user={user} size={84} ring />
            <span className="icon-btn" style={{ position: 'absolute', right: -4, bottom: -4, width: 32, height: 32, background: 'var(--primary)', color: '#fff', borderRadius: '50%', border: '3px solid var(--surface)' }}><Icon name="camera" size={15} /></span>
            <input type="file" accept="image/*" onChange={changeAvatar} style={{ display: 'none' }} />
          </label>
          <div className="grow" style={{ minWidth: 200 }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.5rem' }}>{user.name}</h1>
              {user.verificationStatus === 'approved' && <span className="pill pill-info"><Icon name="shield" size={12} />Verified</span>}
              <span className="pill pill-neutral">{user.role}</span>
            </div>
            <div className="small muted">{user.email} · {user.phone}</div>
            <div className="row small mt-8" style={{ gap: 14, flexWrap: 'wrap' }}>
              <Stars value={user.rating} count={user.ratingCount} />
              <span className="muted">{user.totalRides || 0} trips</span>
              <span className="muted">{inr(user.totalSavings)} saved</span>
              <span className="muted">Member since {fmtDate(user.createdAt)}</span>
            </div>
          </div>
          <Link to={`/u/${user._id}`} className="btn btn-outline btn-sm"><Icon name="eye" size={15} />Public view</Link>
        </div>
        {pct < 100 && (
          <div className="mt-16">
            <div className="between tiny bold mb-8"><span>Profile {pct}% complete</span><span className="faint">Complete profiles get accepted faster</span></div>
            <div style={{ height: 6, borderRadius: 6, background: 'var(--surface-3)' }}><div style={{ width: `${pct}%`, height: '100%', borderRadius: 6, background: 'var(--grad)' }} /></div>
          </div>
        )}
      </div>

      <div className="tabs">
        {TABS.map(t => <button key={t.id} className={`tab ${tab === t.id ? 'on' : ''}`} onClick={() => setParams(t.id === 'profile' ? {} : { tab: t.id })}><Icon name={t.icon} size={16} />{t.label}</button>)}
      </div>

      {tab === 'profile' && (
        <form className="card card-pad" onSubmit={e => { e.preventDefault(); save(form, 'Profile updated ✅') }}>
          <div className="form-grid">
            <div className="field"><label className="label">Full name</label><input className="input" value={form.name} onChange={set('name')} required /></div>
            <div className="field"><label className="label">Mobile</label><input className="input" inputMode="numeric" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} /></div>
            <div className="field"><label className="label">City</label><input className="input" placeholder="Bhopal" value={form.city} onChange={set('city')} /></div>
            <div className="field"><label className="label">State</label><input className="input" placeholder="Madhya Pradesh" value={form.state} onChange={set('state')} /></div>
          </div>
          <div className="field"><label className="label">About you <span className="faint">(shown to co-travellers)</span></label><textarea className="input" maxLength={240} placeholder="e.g. Software engineer, daily MP Nagar ↔ Hinjewadi. Love music, hate traffic." value={form.bio} onChange={set('bio')} style={{ minHeight: 70 }} /></div>
          <div className="field">
            <label className="label">UPI ID — to receive ride payments</label>
            <div className="input-icon"><Icon name="wallet" size={18} /><input className="input mono" placeholder="yourname@okaxis" value={form.upiId} onChange={e => setForm({ ...form, upiId: e.target.value.trim() })} /></div>
            <div className="hint">Riders scan a QR generated from this ID. Money goes straight to your bank.</div>
          </div>
          <button className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" /> : 'Save changes'}</button>
        </form>
      )}

      {tab === 'places' && (
        <div className="stack">
          <div className="card">
            {places.length === 0 ? <div className="empty" style={{ padding: 28 }}><p className="small">Save Home, Work or College to fill routes in one tap.</p></div>
              : places.map(p => (
                <div key={p.label} className="list-row">
                  <div className="list-icon tone-primary"><Icon name={p.label.toLowerCase() === 'home' ? 'home' : p.label.toLowerCase() === 'work' ? 'briefcase' : 'bookmark'} /></div>
                  <div className="grow"><div className="bold small">{p.label}</div><div className="tiny faint truncate">{shortPlace(p.address)}</div></div>
                  <button className="icon-btn" onClick={() => removePlace(p.label)} aria-label="Remove"><Icon name="trash" size={17} /></button>
                </div>
              ))}
          </div>
          <div className="card card-pad">
            <div className="bold mb-16">Add a place</div>
            <div className="chips mb-16">{['Home', 'Work', 'College', 'Gym'].map(l => <span key={l} className={`chip ${newPlace.label === l ? 'on' : ''}`} onClick={() => setNewPlace({ ...newPlace, label: l })}>{l}</span>)}</div>
            <div className="field"><label className="label">Label</label><input className="input" value={newPlace.label} onChange={e => setNewPlace({ ...newPlace, label: e.target.value })} maxLength={20} /></div>
            <div className="field"><label className="label">Location</label><LocationInput value={newPlace.place} onChange={p => setNewPlace(n => ({ ...n, place: p }))} placeholder="Search address…" /></div>
            <button className="btn btn-primary" onClick={addPlace} disabled={saving}><Icon name="plus" size={16} />Save place</button>
          </div>
        </div>
      )}

      {tab === 'verify' && (
        <div className="card card-pad">
          {verState === 'approved' ? (
            <div className="empty"><div className="empty-ic" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}><Icon name="shield" size={28} /></div><h3>You're verified</h3><p>Your profile shows a verified badge to every co-traveller.</p></div>
          ) : verState === 'pending' ? (
            <div className="empty"><div className="empty-ic" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}><Icon name="clock" size={28} /></div><h3>Under review</h3><p>We received your documents. Verification usually completes within 24 hours.</p></div>
          ) : (
            <form onSubmit={submitVerification}>
              {verState === 'rejected' && <div className="banner danger mb-16"><Icon name="alert" />Your previous submission was rejected. Please upload clear, readable photos.</div>}
              <p className="muted small mb-16">Upload a government ID. It is only visible to the SplitFare admin team and never shown to other users.</p>
              <div className="form-grid">
                <div className="field"><label className="label">ID type</label>
                  <select className="input" value={ver.govIdType} onChange={e => setVer({ ...ver, govIdType: e.target.value })}>
                    <option value="aadhar">Aadhaar card</option><option value="pan">PAN card</option><option value="dl">Driving licence</option>
                  </select>
                </div>
                <div className="field"><label className="label">ID number</label><input className="input mono" placeholder="XXXX XXXX XXXX" value={ver.govIdNumber} onChange={e => setVer({ ...ver, govIdNumber: e.target.value })} required /></div>
              </div>
              <div className="grid g-2 mb-16">
                <div><div className="label">Photo of ID</div><ImageUpload label="Upload ID photo" value={ver.govIdImage} onChange={v => setVer({ ...ver, govIdImage: v })} /></div>
                <div><div className="label">Selfie <span className="faint">(optional)</span></div><ImageUpload label="Upload selfie" value={ver.selfieImage} onChange={v => setVer({ ...ver, selfieImage: v })} maxSize={700} /></div>
              </div>
              <button className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" /> : <><Icon name="shield" size={16} />Submit for verification</>}</button>
            </form>
          )}
        </div>
      )}

      {tab === 'safety' && (
        <div className="stack">
          <form className="card card-pad" onSubmit={e => { e.preventDefault(); save({ emergencyContact: ec }, 'Emergency contact saved') }}>
            <div className="bold mb-8">Emergency contact</div>
            <p className="small muted mb-16">When you press SOS during a ride, we offer to call this person right away.</p>
            <div className="form-grid">
              <div className="field"><label className="label">Name</label><input className="input" value={ec.name || ''} onChange={e => setEc({ ...ec, name: e.target.value })} /></div>
              <div className="field"><label className="label">Phone</label><input className="input" inputMode="tel" value={ec.phone || ''} onChange={e => setEc({ ...ec, phone: e.target.value })} /></div>
            </div>
            <div className="field"><label className="label">Relation</label><div className="chips">{['Parent', 'Spouse', 'Sibling', 'Friend'].map(r => <span key={r} className={`chip ${ec.relation === r ? 'on' : ''}`} onClick={() => setEc({ ...ec, relation: r })}>{r}</span>)}</div></div>
            <button className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" /> : 'Save contact'}</button>
          </form>
          <div className="card card-pad stack-sm">
            <div className="bold">Safety tips</div>
            {['Match the number plate and driver photo before boarding.', 'Share your 4-digit OTP only with the driver, in person.', 'Use "Share" on the ride page to send your trip to family.', 'Press SOS on the ride page if you ever feel unsafe — it alerts our team with your location.'].map(t => (
              <div key={t} className="row small" style={{ alignItems: 'flex-start', gap: 10 }}><Icon name="check" size={16} style={{ color: 'var(--success)', marginTop: 2, flexShrink: 0 }} />{t}</div>
            ))}
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="stack">
          <div className="card card-pad">
            <div className="bold mb-16">Appearance</div>
            <div className="seg" style={{ maxWidth: 420 }}>
              {[['light', 'sun', 'Light'], ['dark', 'moon', 'Dark'], ['system', 'monitor', 'Auto']].map(([m, ic, l]) => (
                <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}><Icon name={ic} size={16} />{l}</button>
              ))}
            </div>
          </div>
          <form className="card card-pad" onSubmit={changePw}>
            <div className="bold mb-16">Change password</div>
            <div className="field"><label className="label">Current password</label><input className="input" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={e => setPw({ ...pw, currentPassword: e.target.value })} required /></div>
            <div className="form-grid">
              <div className="field"><label className="label">New password</label><input className="input" type="password" autoComplete="new-password" minLength={6} value={pw.newPassword} onChange={e => setPw({ ...pw, newPassword: e.target.value })} required /></div>
              <div className="field"><label className="label">Confirm new password</label><input className="input" type="password" autoComplete="new-password" value={pw.confirm} onChange={e => setPw({ ...pw, confirm: e.target.value })} required /></div>
            </div>
            <button className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" /> : 'Update password'}</button>
          </form>
          <div className="card card-pad between" style={{ flexWrap: 'wrap' }}>
            <span className="small muted">Signed in as <b>{user.email}</b></span>
            <button className="btn btn-danger" onClick={() => { logout(); navigate('/') }}><Icon name="logout" size={16} />Log out</button>
          </div>
        </div>
      )}
    </div>
  )
}
