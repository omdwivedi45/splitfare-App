import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../utils/api'
import Icon from '../../components/Icon'
import { Empty, Skeletons, StatTile, StatusPill } from '../../components/ui'
import { inr, fmtDateTime, downloadCSV } from '../../utils/helpers'

export default function AdminPayments() {
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    api.get('/admin/payments', { params: { status, page, limit: 25 } }).then(r => setData(r.data)).catch(() => setData({ payments: [], sums: [], pages: 1 }))
  }, [status, page])

  const sum = (s) => data?.sums?.find(x => x._id === s) || { total: 0, n: 0 }
  const payments = data?.payments

  return (
    <div>
      <div className="page-head">
        <div><div className="eyebrow">Admin</div><h1>Payments</h1><p>All UPI and cash settlements between users.</p></div>
        <button className="btn btn-outline" disabled={!payments?.length} onClick={() => downloadCSV('splitfare-payments.csv', payments.map(p => ({
          Date: fmtDateTime(p.createdAt), Payer: p.payer?.name, PayerPhone: p.payer?.phone, Receiver: p.receiver?.name, Amount: p.amount, Method: p.method, Status: p.status, UTR: p.upiTxnId || '', Route: `${p.ride?.origin?.city || ''} → ${p.ride?.destination?.city || ''}`,
        })))}><Icon name="download" size={16} />Export page</button>
      </div>
      <div className="grid g-4 mb-24">
        <StatTile icon="check" label={`Settled · ${sum('paid').n}`} value={inr(sum('paid').total)} tone="success" />
        <StatTile icon="clock" label={`Awaiting confirm · ${sum('pending_confirmation').n}`} value={inr(sum('pending_confirmation').total)} tone="info" />
        <StatTile icon="rupee" label={`Due · ${sum('created').n}`} value={inr(sum('created').total)} tone="warning" />
        <StatTile icon="x" label={`Void · ${sum('failed').n}`} value={inr(sum('failed').total)} tone="danger" />
      </div>
      <div className="chip-scroll mb-16">
        {[['', 'All'], ['created', 'Due'], ['pending_confirmation', 'Awaiting confirm'], ['paid', 'Paid'], ['failed', 'Void']].map(([k, l]) => <span key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => { setStatus(k); setPage(1) }}>{l}</span>)}
      </div>
      {!payments ? <Skeletons n={5} h={56} /> : payments.length === 0 ? <div className="card"><Empty icon="wallet" title="No payments" /></div> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Ride</th><th>Payer → Receiver</th><th>Amount</th><th>Method</th><th>UTR</th><th>Status</th></tr></thead>
            <tbody>
              {payments.map(p => (
                <tr key={p._id}>
                  <td className="small muted">{fmtDateTime(p.createdAt)}</td>
                  <td>{p.ride ? <Link to={`/rides/${p.ride._id}`} className="small bold">{p.ride.origin?.city} → {p.ride.destination?.city}</Link> : '—'}</td>
                  <td className="small">{p.payer?.name} <span className="faint">→</span> {p.receiver?.name}</td>
                  <td className="bold">{inr(p.amount)}</td>
                  <td><span className="pill pill-neutral">{p.method}</span></td>
                  <td className="mono tiny">{p.upiTxnId || '—'}</td>
                  <td><StatusPill status={p.status} kind="pay" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data?.pages > 1 && (
        <div className="row mt-16" style={{ justifyContent: 'center' }}>
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><Icon name="chevronLeft" size={16} /></button>
          <span className="small muted">Page {page} of {data.pages}</span>
          <button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(p => p + 1)}><Icon name="chevronRight" size={16} /></button>
        </div>
      )}
    </div>
  )
}
