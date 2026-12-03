import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import { useSocketEvent } from '../utils/SocketContext'
import api from '../utils/api'
import Icon from '../components/Icon'
import UpiPayModal from '../components/UpiPayModal'
import { Avatar, Empty, Skeletons, StatTile, StatusPill } from '../components/ui'
import { inr, fmtDate, errMsg, downloadCSV } from '../utils/helpers'

export default function Payments() {
  const { user } = useAuth()
  const [payments, setPayments] = useState(null)
  const [filter, setFilter] = useState('all')
  const [payId, setPayId] = useState(null)
  const [busy, setBusy] = useState('')

  const load = () => api.get('/payments/my').then(r => setPayments(r.data.payments)).catch(() => setPayments([]))
  useEffect(() => { load() }, [])
  useSocketEvent('notification', (n) => { if (n.type?.startsWith('payment')) load() })

  const mine = (p) => String(p.payer?._id) === String(user._id)
  const list = payments || []
  const sum = (arr) => arr.reduce((a, p) => a + p.amount, 0)
  const paid = sum(list.filter(p => mine(p) && p.status === 'paid'))
  const received = sum(list.filter(p => !mine(p) && p.status === 'paid'))
  const owe = list.filter(p => mine(p) && p.status === 'created')
  const toConfirm = list.filter(p => !mine(p) && p.status === 'pending_confirmation')
  const toCollect = list.filter(p => !mine(p) && ['created', 'pending_confirmation'].includes(p.status))

  const filtered = list.filter(p => {
    if (filter === 'pay') return mine(p) && ['created', 'pending_confirmation'].includes(p.status)
    if (filter === 'collect') return !mine(p) && ['created', 'pending_confirmation'].includes(p.status)
    if (filter === 'done') return p.status === 'paid'
    return p.status !== 'failed' || filter === 'all'
  })

  const act = async (key, fn, msg) => {
    setBusy(key)
    try { await fn(); toast.success(msg); load() } catch (err) { toast.error(errMsg(err)) } finally { setBusy('') }
  }

  const exportCsv = () => downloadCSV(`splitfare-payments-${new Date().toISOString().slice(0, 10)}.csv`, list.map(p => ({
    Date: fmtDate(p.createdAt), Route: `${p.ride?.origin?.city || ''} → ${p.ride?.destination?.city || ''}`,
    Direction: mine(p) ? 'Paid' : 'Received', Counterparty: mine(p) ? p.receiver?.name : p.payer?.name,
    Amount: p.amount, Method: p.method, Status: p.status, UTR: p.upiTxnId || '',
  })))

  return (
    <div>
      <div className="page-head">
        <div><div className="eyebrow">Wallet</div><h1>Payments</h1><p>Direct UPI between co-travellers — SplitFare never holds your money.</p></div>
        {list.length > 0 && <button className="btn btn-outline" onClick={exportCsv}><Icon name="download" size={17} />Export CSV</button>}
      </div>

      <div className="grid g-4 mb-24">
        <StatTile icon="send" label="Total paid" value={inr(paid)} tone="primary" />
        <StatTile icon="wallet" label="Total received" value={inr(received)} tone="success" />
        <StatTile icon="clock" label={`You owe · ${owe.length}`} value={inr(sum(owe))} tone="warning" />
        <StatTile icon="rupee" label={`To collect · ${toCollect.length}`} value={inr(sum(toCollect))} tone="accent" />
      </div>

      {toConfirm.length > 0 && (
        <div className="card mb-24" style={{ borderColor: 'var(--info)' }}>
          <div className="card-head"><span className="row" style={{ gap: 8, color: 'var(--info)' }}><Icon name="alert" size={18} />Confirm incoming UPI payments</span><span className="pill pill-info">{toConfirm.length}</span></div>
          {toConfirm.map(p => (
            <div key={p._id} className="list-row" style={{ flexWrap: 'wrap' }}>
              <Avatar user={p.payer} size={40} />
              <div className="grow">
                <div className="bold small">{p.payer?.name} sent {inr(p.amount)}</div>
                <div className="tiny faint">UTR <span className="mono bold" style={{ color: 'var(--text)' }}>{p.upiTxnId}</span> · {p.ride?.origin?.city} → {p.ride?.destination?.city}</div>
                <div className="tiny muted mt-8">Check your bank/UPI app for this UTR before confirming.</div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn btn-success btn-sm" disabled={busy === p._id} onClick={() => act(p._id, () => api.post(`/payments/confirm/${p._id}`), 'Payment confirmed ✅')}><Icon name="check" size={15} />Received</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="chip-scroll mb-16">
        {[['all', 'All'], ['pay', `To pay${owe.length ? ` (${owe.length})` : ''}`], ['collect', `To collect${toCollect.length ? ` (${toCollect.length})` : ''}`], ['done', 'Completed']].map(([k, l]) => (
          <span key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l}</span>
        ))}
      </div>

      {payments === null ? <Skeletons n={4} h={72} />
        : filtered.length === 0 ? <div className="card"><Empty icon="wallet" title="Nothing here" text="Payments appear once a co-traveller is accepted on a ride." action={<Link to="/find" className="btn btn-primary">Find a ride</Link>} /></div>
        : (
          <div className="card">
            {filtered.map(p => {
              const out = mine(p)
              const other = out ? p.receiver : p.payer
              return (
                <div key={p._id} className="list-row" style={{ flexWrap: 'wrap' }}>
                  <div className={`list-icon ${out ? 'tone-primary' : 'tone-success'}`}><Icon name={out ? 'send' : 'download'} size={19} /></div>
                  <div className="grow" style={{ minWidth: 160 }}>
                    <div className="bold small">{out ? `To ${other?.name}` : `From ${other?.name}`}</div>
                    <Link to={`/rides/${p.ride?._id}`} className="tiny faint">{p.ride?.origin?.city || '—'} → {p.ride?.destination?.city || '—'} · {fmtDate(p.createdAt)}{p.method === 'cash' ? ' · cash' : ''}</Link>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="bold" style={{ color: out ? 'var(--text)' : 'var(--success)' }}>{out ? '−' : '+'}{inr(p.amount)}</div>
                    <StatusPill status={p.status} kind="pay" />
                  </div>
                  {out && ['created', 'pending_confirmation'].includes(p.status) && (
                    <button className="btn btn-primary btn-sm" onClick={() => setPayId(p._id)}>{p.status === 'created' ? 'Pay now' : 'View'}</button>
                  )}
                  {!out && ['created', 'pending_confirmation'].includes(p.status) && (
                    <div className="row" style={{ gap: 6 }}>
                      <button className="btn btn-outline btn-sm" disabled={busy === p._id} onClick={() => act(p._id, () => api.post(`/payments/cash/${p._id}`), 'Marked as cash received')}>Got cash</button>
                      {p.status === 'created' && <button className="btn btn-ghost btn-sm" title="Remind" disabled={busy === 'r' + p._id} onClick={() => act('r' + p._id, () => api.post(`/payments/remind/${p._id}`), 'Reminder sent')}><Icon name="bell" size={15} /></button>}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

      {!user.upiId && ['driver', 'both'].includes(user.role) && (
        <div className="banner warning mt-24"><Icon name="wallet" />Add your UPI ID so riders can pay you by QR.<Link to="/profile">Add now</Link></div>
      )}

      <UpiPayModal open={!!payId} paymentId={payId} onClose={() => setPayId(null)} onDone={load} />
    </div>
  )
}
