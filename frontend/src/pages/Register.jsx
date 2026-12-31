import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import api from '../utils/api'
import { errMsg, compressImage } from '../utils/helpers'
import { BackButton } from '../components/Screen'
import { Shards, FaceArt } from '../components/Art'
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
      <div className="auth-main">
        {step === 1
          ? <BackButton to="/" />
          : <button type="button" className="icon-btn" onClick={() => setStep(1)} aria-label="Back"><Icon name="arrowLeft" /></button>}

        {step === 1 ? (
          <>
            <h1>SIGN UP</h1>
            <p className="muted small mb-24">Let us know about your self</p>

            <div className="between mb-24">
              <b className="small">Upload your image</b>
              <label className="pick on" style={{ cursor: 'pointer' }}>
                <i style={{ width: 66, height: 66 }}>{avatar ? <img src={avatar} alt="" /> : <Icon name="user" size={28} />}</i>
                <input type="file" accept="image/*" onChange={pickPhoto} style={{ display: 'none' }} />
                <span className="tiny faint row" style={{ gap: 4 }}><Icon name="camera" size={12} />Optional</span>
              </label>
            </div>

            <div className="between mb-24">
              <b className="small">Gender</b>
              <div className="row" style={{ gap: 14 }}>
                {['male', 'female', 'other'].map(g => (
                  <button type="button" key={g} className={`pick ${form.gender === g ? 'on' : ''}`} onClick={() => setForm({ ...form, gender: g })}>
                    <i><FaceArt kind={g} /></i><span style={{ textTransform: 'capitalize' }}>{g}</span>
                  </button>
                ))}
              </div>
            </div>

            <b className="small">Age</b>
            <div className="chips mt-8 mb-24" style={{ justifyContent: 'space-between', gap: 4 }}>
              {['15-20', '21-30', '31-40', '41-50', '50+'].map(a => <button type="button" key={a} className={`chip ${form.ageGroup === a ? 'on' : ''}`} style={{ padding: '0 11px' }} onClick={() => setForm({ ...form, ageGroup: a })}>{a}</button>)}
            </div>

            <b className="small">I want to join as</b>
            <div className="chips mt-8 mb-24">
              {ROLES.map(([id, label]) => <button type="button" key={id} className={`chip ${form.role === id ? 'on' : ''}`} onClick={() => setForm({ ...form, role: id })}>{label}</button>)}
            </div>

            <button type="button" className="btn btn-line btn-lg btn-block" onClick={() => setStep(2)}>Next</button>
          </>
        ) : (
          <form onSubmit={submit}>
            <h1>Sign up to SplitFare</h1>
            <p className="muted small mb-16">Enter your mobile number</p>
            <div className="phone-box">
              <label>🇮🇳 +91
                <input type="tel" inputMode="numeric" autoComplete="tel-national" autoFocus value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} required />
              </label>
            </div>
            <label className="uline"><span>Full name</span><input autoComplete="name" value={form.name} onChange={set('name')} required /></label>
            <label className="uline"><span>Email</span><input type="email" autoComplete="email" value={form.email} onChange={set('email')} required /></label>
            <label className="uline"><span>City</span><input autoComplete="address-level2" value={form.city} onChange={set('city')} /></label>
            <label className="uline">
              <span>Password (at least 6 characters)</span>
              <input type={show ? 'text' : 'password'} autoComplete="new-password" value={form.password} onChange={set('password')} required />
              <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}><Icon name={show ? 'ban' : 'eye'} size={17} /></button>
            </label>
            <button className="btn btn-primary btn-lg btn-block" disabled={loading}>{loading ? <span className="spinner" /> : 'Create account'}</button>
          </form>
        )}
        <p className="text-center small muted mt-24">Already have an account? <Link to="/login" className="bold" style={{ color: 'var(--primary-ink)' }}>Log in</Link></p>
      </div>
      <Shards />
    </div>
  )
}
