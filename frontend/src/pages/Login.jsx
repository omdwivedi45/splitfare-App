import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import { errMsg, firstName } from '../utils/helpers'
import { BackButton } from '../components/Screen'
import { Logo } from '../components/Art'
import Icon from '../components/Icon'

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
    <div className="auth-screen">
      <div className="auth-hero">
        <BackButton to="/" />
        <div className="logo-chip"><Logo size={30} /></div>
        <h1>Welcome back</h1>
        <p>Log in to find your next ride</p>
      </div>

      <div className="auth-card">
        {params.get('expired') && <div className="banner warning mb-16"><Icon name="clock" />Your session expired. Please log in again.</div>}

        <form onSubmit={e => { e.preventDefault(); doLogin(form.emailOrPhone, form.password) }}>
          <div className="field">
            <label className="label">Email or phone</label>
            <div className="input-icon">
              <Icon name="mail" size={18} />
              <input className="input" autoComplete="username" value={form.emailOrPhone} onChange={e => setForm({ ...form, emailOrPhone: e.target.value })} required />
            </div>
          </div>
          <div className="field">
            <label className="label">Password</label>
            <div className="input-icon">
              <Icon name="lock" size={18} />
              <input className="input" type={show ? 'text' : 'password'} autoComplete="current-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
              <button type="button" className="input-action icon-btn" style={{ width: 32, height: 32 }} onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}><Icon name={show ? 'ban' : 'eye'} size={17} /></button>
            </div>
          </div>
          <div style={{ textAlign: 'right', margin: '-8px 0 20px' }}>
            <button type="button" className="plain-btn tiny faint" onClick={() => toast('Password reset is not available yet. Please contact support.')}>Forgot password?</button>
          </div>
          <button className="btn btn-grad btn-lg btn-block" disabled={loading}>{loading ? <span className="spinner" /> : 'Log in'}</button>
        </form>

        <p className="text-center small muted mt-24">Don’t have an account? <Link to="/register" className="bold" style={{ color: 'var(--primary-ink)' }}>Sign Up</Link></p>
        <button type="button" className="btn btn-google btn-lg btn-block mt-16" onClick={() => toast('Google login is not set up yet.')}><i>G</i>Or Login with Google</button>
      </div>
    </div>
  )
}
