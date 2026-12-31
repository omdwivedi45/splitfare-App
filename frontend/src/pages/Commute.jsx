import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import api from '../utils/api'
import { errMsg } from '../utils/helpers'
import { ScreenHead } from '../components/Screen'
import { Month, WEEK } from '../components/DateTimePicker'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Commute() {
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const saved = user.commute || {}
  const [days, setDays] = useState(saved.days?.length ? saved.days : DAYS.slice(0, 5))
  const [leaveHome, setLeaveHome] = useState(saved.leaveHome || '08:00')
  const [leaveWork, setLeaveWork] = useState(saved.leaveWork || '17:00')
  const [busy, setBusy] = useState(false)

  const weekday = (key) => DAYS[(new Date(`${key}T12:00`).getDay() + 6) % 7]
  const toggle = (d) => setDays(cur => cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d])
  const today = new Date()

  const save = async () => {
    setBusy(true)
    try {
      const res = await api.put('/auth/update-profile', { commute: { days, leaveHome, leaveWork } })
      updateUser(res.data.user)
      toast.success('Schedule saved')
      navigate('/dashboard')
    } catch (err) { toast.error(errMsg(err, 'Could not save')) } finally { setBusy(false) }
  }

  return (
    <>
      <ScreenHead title="" right={params.get('welcome') ? <span /> : undefined} />
      <main className="screen">
        <h2 style={{ fontSize: '1.5rem', margin: '14px 0 6px' }}>Let’s set up your<br />commuting schedule</h2>
        <p className="small muted mb-24">You can change it anytime</p>
        <div className="week-toggles mb-16">
          {DAYS.map(d => <button key={d} className={days.includes(d) ? 'on' : ''} onClick={() => toggle(d)}>{d}</button>)}
        </div>
        <div className="card card-pad-sm">
          <div className="cal-week faint">{WEEK.map(w => <span key={w}>{w}</span>)}</div>
          {[0, 1].map(i => <Month key={i} first={new Date(today.getFullYear(), today.getMonth() + i, 1)} isOn={k => days.includes(weekday(k))} onPick={k => toggle(weekday(k))} />)}
        </div>
        <p className="tiny faint mt-8 mb-8">Highlighted dates are your commute days. Tap a date to switch that weekday on or off.</p>
        <label className="time-row">Leave home<input type="time" value={leaveHome} onChange={e => setLeaveHome(e.target.value)} /></label>
        <label className="time-row">Leave work<input type="time" value={leaveWork} onChange={e => setLeaveWork(e.target.value)} /></label>
        <button className="btn btn-primary btn-lg btn-block" style={{ marginTop: 24 }} disabled={busy} onClick={save}>{busy ? <span className="spinner" /> : 'Continue'}</button>
        <button className="btn btn-ghost btn-block mt-8" onClick={() => navigate('/dashboard')}>Skip</button>
      </main>
    </>
  )
}
