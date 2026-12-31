import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import api from '../utils/api'
import { errMsg, compressImage } from '../utils/helpers'
import { BackButton } from '../components/Screen'
import { Logo, FaceArt } from '../components/Art'
import Icon from '../components/Icon'

const ROLES = [['rider', 'Rider'], ['driver', 'Driver'], ['both', 'Both']]

export default function Register() {
  const { register, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [show, setShow] = useState(false)
  const [avatar, setAvatar] = useState('')
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', gender: 'male', ageGroup: '', role: params.get('role') === 'driver' ? 'driver' : 'rider', city: '' })
  const set = k => e => setForm({ ...form, [k]: e.target.value })

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try { setAvatar(await compressImage(file, 400, 0.82)) } catch (err) { toast.error(err.message) }
    e.target.value = ''
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!/^[6-9]\d{9}$/.test(form.phone)) return toast.error('Enter a valid 10-digit mobile number')
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters')
    setLoading(true)
    try {
      await register({ ...form, email: form.email.trim() })
      // The photo goes up in the background so sign-up never waits on it
      if (avatar) api.put('/auth/update-profile', { avatar }).then(refreshUser).catch(() => toast.error('Photo not saved. Add it from your profile.'))
      toast.success('Welcome to SplitFare 🎉')
      navigate(form.role === 'rider' ? '/commute?welcome=1' : '/vehicles?welcome=1')
    } catch (err) {
      toast.error(errMsg(err, 'Registration failed'))
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-screen">
      <div className="auth-hero">
        {step === 1
          ? <BackButton to="/" />
          : <button type="button" className="icon-btn" onClick={() => setStep(1)} aria-label="Back"><Icon name="arrowLeft" /></button>}
        <div className="logo-chip"><Logo size={30} /></div>
        <h1>{step === 1 ? 'Create your profile' : 'Almost there'}</h1>
        <p>{step === 1 ? 'Let us know about yourself' : 'Just your contact details to go'}</p>
      </div>

      <div className="auth-card">
        {step === 1 ? (
          <>
            <div className="between mb-24">
              <span className="opt-label" style={{ marginBottom: 0 }}>Upload your image</span>
              <label className="pick on" style={{ cursor: 'pointer' }}>
                <i style={{ width: 66, height: 66 }}>{avatar ? <img src={avatar} alt="" /> : <Icon name="user" size={28} />}</i>
                <input type="file" accept="image/*" onChange={pickPhoto} style={{ display: 'none' }} />
                <span className="tiny faint row" style={{ gap: 4 }}><Icon name="camera" size={12} />Optional</span>
              </label>
            </div>

            <span className="opt-label">Gender</span>
            <div className="row mb-24" style={{ gap: 14 }}>
              {['male', 'female', 'other'].map(g => (
                <button type="button" key={g} className={`pick ${form.gender === g ? 'on' : ''}`} onClick={() => setForm({ ...form, gender: g })}>
                  <i><FaceArt kind={g} /></i><span style={{ textTransform: 'capitalize' }}>{g}</span>
                </button>
              ))}
            </div>

            <span className="opt-label">Age</span>
            <div className="opt-grid mb-24" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
              {['15-20', '21-30', '31-40', '41-50', '50+'].map(a => <button type="button" key={a} className={`opt-box ${form.ageGroup === a ? 'on' : ''}`} onClick={() => setForm({ ...form, ageGroup: a })}>{a}</button>)}
            </div>

            <span className="opt-label">I want to join as</span>
            <div className="opt-grid mb-24" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {ROLES.map(([id, label]) => <button type="button" key={id} className={`opt-box ${form.role === id ? 'on' : ''}`} onClick={() => setForm({ ...form, role: id })}>{label}</button>)}
            </div>

            <button type="button" className="btn btn-grad btn-lg btn-block" onClick={() => setStep(2)}>Next</button>
          </>
        ) : (
          <form onSubmit={submit}>
            <div className="phone-box">
              <label>🇮🇳 +91
                <input type="tel" inputMode="numeric" autoComplete="tel-national" autoFocus value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} required />
              </label>
            </div>
            <div className="field">
              <label className="label">Full name</label>
              <div className="input-icon"><Icon name="user" size={18} /><input className="input" autoComplete="name" value={form.name} onChange={set('name')} required /></div>
            </div>
            <div className="field">
              <label className="label">Email</label>
              <div className="input-icon"><Icon name="mail" size={18} /><input className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} required /></div>
            </div>
            <div className="field">
              <label className="label">City</label>
              <div className="input-icon"><Icon name="pin" size={18} /><input className="input" autoComplete="address-level2" value={form.city} onChange={set('city')} /></div>
            </div>
            <div className="field">
              <label className="label">Password (at least 6 characters)</label>
              <div className="input-icon">
                <Icon name="lock" size={18} />
                <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={form.password} onChange={set('password')} required />
                <button type="button" className="input-action icon-btn" style={{ width: 32, height: 32 }} onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}><Icon name={show ? 'ban' : 'eye'} size={17} /></button>
              </div>
            </div>
            <button className="btn btn-grad btn-lg btn-block" disabled={loading}>{loading ? <span className="spinner" /> : 'Create account'}</button>
          </form>
        )}
        <p className="text-center small muted mt-24">Already have an account? <Link to="/login" className="bold" style={{ color: 'var(--primary-ink)' }}>Log in</Link></p>
      </div>
    </div>
  )
}
