import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import { errMsg, firstName } from '../utils/helpers'
import Icon from '../components/Icon'
import AuthArt from './AuthArt'

const DEMO = [
  { label: 'Rider', who: 'Priya Singh', email: 'rider@splitfare.in', pw: 'test123', icon: 'user' },
  { label: 'Driver', who: 'Rahul Verma', email: 'driver@splitfare.in', pw: 'test123', icon: 'car' },
  { label: 'Admin', who: 'Platform admin', email: 'admin@splitfare.in', pw: 'admin123', icon: 'shield' },
]

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ emailOrPhone: '', password: '' })
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)

  const doLogin = async (emailOrPhone, password) => {
    setLoading(true)
    try {
      const user = await login(emailOrPhone.trim(), password)
      toast.success(`Welcome back, ${firstName(user.name)}! 👋`)
      navigate(user.role === 'admin' ? '/admin' : '/dashboard')
    } catch (err) {
      toast.error(errMsg(err, 'Login failed'))
    } finally { setLoading(false) }
  }

  return (
    <div className="auth">
      <AuthArt title="Welcome back. Your ride buddies are waiting." points={['Live matches near your route', 'Pay your share by UPI in one tap', 'OTP-verified pickups for safety']} />
      <div className="auth-form">
        <div className="auth-box rise">
          <Link to="/" className="brand hide-desktop" style={{ padding: '0 0 24px' }}><span className="brand-mark"><Icon name="route" size={19} /></span>SplitFare</Link>
          <h1>Log in</h1>
          <p className="muted mb-24">Use your email or phone number.</p>
          {params.get('expired') && <div className="banner warning mb-16"><Icon name="clock" />Your session expired. Please log in again.</div>}

          <form onSubmit={e => { e.preventDefault(); doLogin(form.emailOrPhone, form.password) }}>
            <div className="field">
              <label className="label">Email or phone</label>
              <div className="input-icon"><Icon name="mail" size={18} /><input className="input" autoComplete="username" placeholder="you@email.com or 98765 43210" value={form.emailOrPhone} onChange={e => setForm({ ...form, emailOrPhone: e.target.value })} required /></div>
            </div>
            <div className="field">
              <label className="label">Password</label>
              <div className="input-icon">
                <Icon name="lock" size={18} />
                <input className="input" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Your password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
                <button type="button" className="btn btn-ghost btn-sm input-action" onClick={() => setShow(s => !s)}>{show ? 'Hide' : 'Show'}</button>
              </div>
            </div>
            <button className="btn btn-primary btn-lg btn-block" disabled={loading}>{loading ? <span className="spinner" /> : <>Log in <Icon name="arrowRight" size={18} /></>}</button>
          </form>

          <p className="text-center small muted mt-24">New here? <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 700, marginLeft: 4 }}>Create a free account</Link></p>

          <div className="divider" style={{ margin: '28px 0 16px' }} />
          <div className="tiny faint bold mb-8" style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>One-tap demo login</div>
          <div className="demo-grid">
            {DEMO.map(d => (
              <button key={d.email} className="demo-btn" disabled={loading} onClick={() => doLogin(d.email, d.pw)}>
                <span className="stat-icon tone-primary" style={{ width: 34, height: 34 }}><Icon name={d.icon} size={17} /></span>
                <div className="grow"><div className="bold small">{d.label} · {d.who}</div><div className="tiny faint">{d.email}</div></div>
                <Icon name="chevronRight" size={16} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
