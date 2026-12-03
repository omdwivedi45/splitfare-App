import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import { errMsg } from '../utils/helpers'
import Icon from '../components/Icon'
import AuthArt from './AuthArt'

const ROLES = [
  { id: 'rider', label: 'Rider', icon: 'user', desc: 'I need lifts' },
  { id: 'driver', label: 'Driver', icon: 'car', desc: 'I have seats' },
  { id: 'both', label: 'Both', icon: 'swap', desc: 'Either way' },
]

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [show, setShow] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', gender: 'male', role: 'rider', city: '' })
  const set = k => e => setForm({ ...form, [k]: e.target.value })

  const strength = form.password.length >= 10 && /\d/.test(form.password) && /[A-Za-z]/.test(form.password) ? 3 : form.password.length >= 8 ? 2 : form.password.length >= 6 ? 1 : 0

  const submit = async (e) => {
    e.preventDefault()
    if (!/^[6-9]\d{9}$/.test(form.phone)) return toast.error('Enter a valid 10-digit mobile number')
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters')
    setLoading(true)
    try {
      await register({ ...form, email: form.email.trim() })
      toast.success('Welcome to SplitFare 🎉')
      navigate(form.role === 'rider' ? '/dashboard' : '/vehicles?welcome=1')
    } catch (err) {
      toast.error(errMsg(err, 'Registration failed'))
    } finally { setLoading(false) }
  }

  return (
    <div className="auth">
      <AuthArt title="Join the smarter way to commute." points={['Free forever — no platform fees', 'Ride with verified people', 'Save money and CO₂ every trip']} />
      <div className="auth-form">
        <div className="auth-box rise" style={{ maxWidth: 480 }}>
          <Link to="/" className="brand hide-desktop" style={{ padding: '0 0 24px' }}><span className="brand-mark"><Icon name="route" size={19} /></span>SplitFare</Link>
          <h1>Create account</h1>
          <p className="muted mb-24">Takes less than a minute.</p>

          <label className="label">I want to join as</label>
          <div className="grid g-3 mb-16" style={{ gap: 8, gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {ROLES.map(r => (
              <button type="button" key={r.id} onClick={() => setForm({ ...form, role: r.id })}
                className="card card-pad-sm col" style={{ alignItems: 'center', gap: 4, cursor: 'pointer', borderColor: form.role === r.id ? 'var(--primary)' : undefined, background: form.role === r.id ? 'var(--primary-soft)' : undefined, borderWidth: 1.5 }}>
                <Icon name={r.icon} size={20} style={{ color: form.role === r.id ? 'var(--primary)' : 'var(--text-3)' }} />
                <span className="bold small">{r.label}</span>
                <span className="tiny faint">{r.desc}</span>
              </button>
            ))}
          </div>

          <form onSubmit={submit}>
            <div className="field"><label className="label">Full name</label><input className="input" autoComplete="name" placeholder="Arjun Sharma" value={form.name} onChange={set('name')} required /></div>
            <div className="field"><label className="label">Email</label><input className="input" type="email" autoComplete="email" placeholder="arjun@email.com" value={form.email} onChange={set('email')} required /></div>
            <div className="form-grid">
              <div className="field"><label className="label">Mobile number</label><input className="input" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="9876543210" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} required /></div>
              <div className="field"><label className="label">City</label><input className="input" placeholder="Bhopal" value={form.city} onChange={set('city')} /></div>
            </div>
            <div className="field">
              <label className="label">Gender <span className="faint">(enables women-only rides)</span></label>
              <div className="seg">
                {['male', 'female', 'other'].map(g => <button type="button" key={g} className={form.gender === g ? 'on' : ''} onClick={() => setForm({ ...form, gender: g })} style={{ textTransform: 'capitalize' }}>{g}</button>)}
              </div>
            </div>
            <div className="field">
              <label className="label">Password</label>
              <div className="input-icon">
                <Icon name="lock" size={18} />
                <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 6 characters" value={form.password} onChange={set('password')} required />
                <button type="button" className="btn btn-ghost btn-sm input-action" onClick={() => setShow(s => !s)}>{show ? 'Hide' : 'Show'}</button>
              </div>
              {form.password && (
                <div className="row mt-8" style={{ gap: 4 }}>
                  {[1, 2, 3].map(i => <div key={i} style={{ flex: 1, height: 4, borderRadius: 4, background: i <= strength ? ['', 'var(--danger)', 'var(--warning)', 'var(--success)'][strength] : 'var(--surface-3)' }} />)}
                  <span className="tiny faint" style={{ marginLeft: 6, minWidth: 44 }}>{['Too short', 'Weak', 'Good', 'Strong'][strength]}</span>
                </div>
              )}
            </div>
            <button className="btn btn-grad btn-lg btn-block" disabled={loading}>{loading ? <span className="spinner" /> : <>Create account <Icon name="arrowRight" size={18} /></>}</button>
          </form>
          <p className="text-center small muted mt-24">Already have an account? <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 700, marginLeft: 4 }}>Log in</Link></p>
        </div>
      </div>
    </div>
  )
}
