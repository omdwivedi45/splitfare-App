import { useState } from 'react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import Icon from '../../components/Icon'
import { errMsg } from '../../utils/helpers'

const TEMPLATES = [
  ['🎉 Weekend offer', 'Share a ride this weekend and save more on your trips. Happy travelling!'],
  ['🛡️ Safety reminder', 'Always verify the number plate and share your OTP only at pickup. Use SOS if you ever feel unsafe.'],
  ['🔧 Scheduled maintenance', 'SplitFare will be briefly unavailable tonight between 2–3 AM for upgrades.'],
]

export default function AdminBroadcast() {
  const [form, setForm] = useState({ title: '', body: '', role: '' })
  const [busy, setBusy] = useState(false)

  const send = async (e) => {
    e.preventDefault()
    if (!confirm(`Send this to ${form.role ? `all ${form.role}s` : 'every user'}?`)) return
    setBusy(true)
    try {
      const r = await api.post('/admin/broadcast', form)
      toast.success(r.data.message)
      setForm({ title: '', body: '', role: '' })
    } catch (err) { toast.error(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <div className="content narrow" style={{ padding: 0 }}>
      <div className="page-head"><div><div className="eyebrow">Admin</div><h1>Broadcast</h1><p>Send an in-app announcement. Online users see it instantly.</p></div></div>
      <div className="split">
        <form className="card card-pad" onSubmit={send}>
          <div className="field"><label className="label">Audience</label>
            <div className="seg">{[['', 'Everyone'], ['rider', 'Riders'], ['driver', 'Drivers'], ['both', 'Both']].map(([k, l]) => <button type="button" key={k} className={form.role === k ? 'on' : ''} onClick={() => setForm({ ...form, role: k })}>{l}</button>)}</div>
          </div>
          <div className="field"><label className="label">Title</label><input className="input" maxLength={80} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required /></div>
          <div className="field"><label className="label">Message</label><textarea className="input" maxLength={300} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} /></div>
          <button className="btn btn-grad btn-block" disabled={busy || !form.title}>{busy ? <span className="spinner" /> : <><Icon name="megaphone" size={17} />Send broadcast</>}</button>
        </form>
        <div className="stack">
          <div className="card card-pad">
            <div className="label">Preview</div>
            <div className="notif unread" style={{ borderRadius: 12, border: '1px solid var(--border)' }}>
              <div className="ic tone-accent"><Icon name="megaphone" size={17} /></div>
              <div className="grow"><div className="t">{form.title || 'Your title'}</div><div className="b">{form.body || 'Your message appears here.'}</div><div className="time">just now</div></div>
            </div>
          </div>
          <div className="card">
            <div className="card-head">Templates</div>
            {TEMPLATES.map(([t, b]) => (
              <button key={t} className="list-row" style={{ width: '100%', background: 'none', border: 'none', borderBottom: '1px solid var(--border)', textAlign: 'left' }} onClick={() => setForm({ ...form, title: t, body: b })}>
                <div className="grow"><div className="bold small">{t}</div><div className="tiny faint truncate">{b}</div></div><Icon name="chevronRight" size={15} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
