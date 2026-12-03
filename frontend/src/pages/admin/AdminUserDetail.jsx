import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import Icon from '../../components/Icon'
import { Avatar, Loader, Modal, Stars, StatusPill } from '../../components/ui'
import { inr, fmtDate, fmtDateTime, errMsg, VEHICLE_ICON } from '../../utils/helpers'

export default function AdminUserDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [img, setImg] = useState(null)
  const [note, setNote] = useState('')

  const load = () => api.get(`/admin/users/${id}`).then(r => setData(r.data)).catch(() => navigate('/admin/users'))
  useEffect(() => { load() }, [id])

  const act = async (fn, msg) => { try { const r = await fn(); toast.success(r.data.message || msg); load() } catch (err) { toast.error(errMsg(err)) } }

  if (!data) return <Loader />
  const { user: u, vehicles, rides, payments } = data
  const ID_LABEL = { aadhar: 'Aadhaar', pan: 'PAN', dl: 'Driving licence' }

  return (
    <div>
      <button className="btn btn-ghost btn-sm mb-16" onClick={() => navigate('/admin/users')}><Icon name="arrowLeft" size={16} />All users</button>
      <div className="split-r" style={{ gridTemplateColumns: 'minmax(300px, 380px) minmax(0, 1fr)' }}>
        <div className="stack">
          <div className="card card-pad" style={{ textAlign: 'center' }}>
            <div className="center mb-16"><Avatar user={u} size={88} ring /></div>
            <h2 style={{ fontSize: '1.3rem' }}>{u.name}</h2>
            <div className="small muted">{u.email}</div>
            <div className="small muted mono">{u.phone}</div>
            <div className="chips mt-16" style={{ justifyContent: 'center' }}>
              <span className="pill pill-neutral">{u.role}</span>
              <span className={`pill pill-dot pill-${u.isActive ? 'success' : 'danger'}`}>{u.isActive ? 'active' : 'disabled'}</span>
              <span className="pill pill-neutral">{u.gender}</span>
            </div>
            <div className="grid g-3 mt-16" style={{ gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
              <div className="soft-card card-pad-sm"><div className="bold">{u.totalRides}</div><div className="tiny faint">trips</div></div>
              <div className="soft-card card-pad-sm"><div className="bold">{u.rating?.toFixed(1)}</div><div className="tiny faint">{u.ratingCount} reviews</div></div>
              <div className="soft-card card-pad-sm"><div className="bold">{inr(u.totalSavings)}</div><div className="tiny faint">saved</div></div>
            </div>
            <div className="stack-sm mt-16 small" style={{ textAlign: 'left' }}>
              <div className="between"><span className="faint">City</span><span>{u.city || '—'}{u.state ? `, ${u.state}` : ''}</span></div>
              <div className="between"><span className="faint">UPI</span><span className="mono">{u.upiId || '—'}</span></div>
              <div className="between"><span className="faint">Emergency</span><span>{u.emergencyContact?.phone ? `${u.emergencyContact.name || ''} ${u.emergencyContact.phone}` : '—'}</span></div>
              <div className="between"><span className="faint">Joined</span><span>{fmtDate(u.createdAt)}</span></div>
              <div className="between"><span className="faint">Last seen</span><span>{fmtDateTime(u.lastSeen)}</span></div>
            </div>
            <button className={`btn btn-block mt-16 ${u.isActive ? 'btn-danger' : 'btn-soft'}`} onClick={() => confirm(`${u.isActive ? 'Disable' : 'Enable'} this account?`) && act(() => api.put(`/admin/users/${u._id}/toggle`))}>
              <Icon name={u.isActive ? 'ban' : 'check'} size={16} />{u.isActive ? 'Disable account' : 'Enable account'}
            </button>
          </div>

          <div className="card card-pad">
            <div className="between mb-16"><b>Identity verification</b><span className={`pill pill-${u.verificationStatus === 'approved' ? 'success' : u.verificationStatus === 'rejected' ? 'danger' : 'warning'}`}>{u.govIdType ? u.verificationStatus : 'not submitted'}</span></div>
            {u.govIdType ? (
              <>
                <div className="small mb-16"><span className="faint">{ID_LABEL[u.govIdType]}:</span> <span className="mono bold">{u.govIdNumber}</span></div>
                <div className="grid g-2" style={{ gap: 8, gridTemplateColumns: '1fr 1fr' }}>
                  {[['ID', u.govIdImage], ['Selfie', u.selfieImage]].map(([l, src]) => (
                    <button key={l} className="upload" style={{ padding: 8 }} onClick={() => src && setImg(src)} disabled={!src}>
                      {src ? <img src={src} alt={l} style={{ maxHeight: 110 }} /> : <Icon name="camera" />}<span className="tiny">{l}</span>
                    </button>
                  ))}
                </div>
                <input className="input mt-16" placeholder="Note to user (shown if rejected)" value={note} onChange={e => setNote(e.target.value)} />
                <div className="row mt-8">
                  <button className="btn btn-success grow" onClick={() => act(() => api.put(`/admin/users/${u._id}/verify`, { verificationStatus: 'approved' }))}>Approve</button>
                  <button className="btn btn-danger grow" onClick={() => act(() => api.put(`/admin/users/${u._id}/verify`, { verificationStatus: 'rejected', note }))}>Reject</button>
                </div>
              </>
            ) : <p className="small muted">This user hasn't submitted any documents yet.</p>}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">Vehicles <span className="faint small">{vehicles.length}</span></div>
            {vehicles.length === 0 ? <div className="empty" style={{ padding: 24 }}><p className="small">No vehicles</p></div> : vehicles.map(v => (
              <div key={v._id} className="list-row">
                <div className="list-icon tone-primary" style={{ fontSize: '1.4rem' }}>{VEHICLE_ICON[v.type]}</div>
                <div className="grow"><div className="bold small">{v.brand} {v.model} · <span className="mono">{v.plateNumber}</span></div><div className="tiny faint">{v.year} · {v.color} · {v.availableSeats} seats{v.isActive ? '' : ' · removed'}</div></div>
                <span className={`pill pill-${v.verificationStatus === 'approved' ? 'success' : v.verificationStatus === 'rejected' ? 'danger' : 'warning'}`}>{v.verificationStatus}</span>
              </div>
            ))}
          </div>
          <div className="card">
            <div className="card-head">Rides posted <span className="faint small">{rides.length}</span></div>
            {rides.length === 0 ? <div className="empty" style={{ padding: 24 }}><p className="small">No rides</p></div> : rides.map(r => (
              <Link key={r._id} to={`/rides/${r._id}`} className="list-row">
                <div className="grow"><div className="bold small">{r.origin?.city} → {r.destination?.city}</div><div className="tiny faint">{fmtDateTime(r.departureTime)} · {r.role} · {inr(r.farePerPerson)}</div></div>
                <StatusPill status={r.status} />
              </Link>
            ))}
          </div>
          <div className="card">
            <div className="card-head">Payments <span className="faint small">{payments.length}</span></div>
            {payments.length === 0 ? <div className="empty" style={{ padding: 24 }}><p className="small">No payments</p></div> : payments.map(p => (
              <div key={p._id} className="list-row">
                <div className={`list-icon ${String(p.payer) === String(u._id) ? 'tone-primary' : 'tone-success'}`}><Icon name={String(p.payer) === String(u._id) ? 'send' : 'download'} size={18} /></div>
                <div className="grow"><div className="bold small">{inr(p.amount)} · {String(p.payer) === String(u._id) ? 'paid' : 'received'}</div><div className="tiny faint">{p.ride?.origin?.city} → {p.ride?.destination?.city} · {fmtDate(p.createdAt)}{p.upiTxnId ? ` · UTR ${p.upiTxnId}` : ''}</div></div>
                <StatusPill status={p.status} kind="pay" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <Modal open={!!img} onClose={() => setImg(null)} width={720}><img src={img} alt="Document" style={{ width: '100%', borderRadius: 12 }} /></Modal>
    </div>
  )
}
