import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import Icon from '../../components/Icon'
import { Avatar, Empty, Modal, Skeletons } from '../../components/ui'
import { fmtDate, errMsg, VEHICLE_ICON } from '../../utils/helpers'

export default function AdminVehicles() {
  const [vehicles, setVehicles] = useState(null)
  const [status, setStatus] = useState('pending')
  const [img, setImg] = useState(null)
  const [notes, setNotes] = useState({})

  const load = () => api.get('/admin/vehicles', { params: { verificationStatus: status, limit: 50 } }).then(r => setVehicles(r.data.vehicles)).catch(() => setVehicles([]))
  useEffect(() => { setVehicles(null); load() }, [status])

  const verify = async (v, verificationStatus) => {
    try {
      await api.put(`/admin/vehicles/${v._id}/verify`, { verificationStatus, verificationNote: notes[v._id] || '' })
      toast.success(`${v.plateNumber} ${verificationStatus}`)
      load()
    } catch (err) { toast.error(errMsg(err)) }
  }

  return (
    <div>
      <div className="page-head"><div><div className="eyebrow">Admin</div><h1>Vehicle verification</h1><p>Check documents and approve vehicles riders can trust.</p></div></div>
      <div className="chip-scroll mb-24">
        {[['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['', 'All']].map(([k, l]) => <span key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{l}</span>)}
      </div>
      {vehicles === null ? <Skeletons n={3} h={200} /> : vehicles.length === 0 ? <div className="card"><Empty icon="car" title="Nothing here" text={status === 'pending' ? 'The review queue is empty. 🎉' : 'No vehicles in this state.'} /></div> : (
        <div className="grid g-auto">
          {vehicles.map(v => (
            <div key={v._id} className="card card-pad stack-sm">
              <div className="row">
                <div className="list-icon tone-primary" style={{ fontSize: '1.6rem', width: 52, height: 52 }}>{VEHICLE_ICON[v.type]}</div>
                <div className="grow"><div className="bold">{v.brand} {v.model}</div><div className="small muted">{v.year} · {v.color} · {v.fuelType}</div></div>
                <span className={`pill pill-${v.verificationStatus === 'approved' ? 'success' : v.verificationStatus === 'rejected' ? 'danger' : 'warning'}`}>{v.verificationStatus}</span>
              </div>
              <div className="mono bold center" style={{ background: 'var(--surface-2)', border: '1.5px solid var(--border-strong)', borderRadius: 8, padding: 6, letterSpacing: '0.12em' }}>{v.plateNumber}</div>
              <Link to={`/admin/users/${v.owner?._id}`} className="row small"><Avatar user={v.owner} size={28} /><span className="grow"><b>{v.owner?.name}</b> <span className="faint">· {v.owner?.phone}</span></span><Icon name="chevronRight" size={15} /></Link>
              <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {[['RC', v.rcImage], ['Insurance', v.insuranceImage], ['PUC', v.pollutionImage]].map(([l, src]) => (
                  <button key={l} className="upload" style={{ padding: 6, gap: 2 }} disabled={!src} onClick={() => setImg(src)}>
                    {src ? <img src={src} alt={l} style={{ maxHeight: 60 }} /> : <Icon name="x" size={16} />}<span className="tiny">{l}</span>
                  </button>
                ))}
              </div>
              <div className="tiny faint">Added {fmtDate(v.createdAt)} · {v.capacity} seats total</div>
              {v.verificationStatus !== 'approved' && <input className="input" style={{ height: 38 }} placeholder="Note (e.g. RC photo blurry)" value={notes[v._id] || ''} onChange={e => setNotes({ ...notes, [v._id]: e.target.value })} />}
              <div className="row">
                {v.verificationStatus !== 'approved' && <button className="btn btn-success btn-sm grow" onClick={() => verify(v, 'approved')}><Icon name="check" size={15} />Approve</button>}
                {v.verificationStatus !== 'rejected' && <button className="btn btn-danger btn-sm grow" onClick={() => verify(v, 'rejected')}>Reject</button>}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!img} onClose={() => setImg(null)} width={720}><img src={img} alt="Document" style={{ width: '100%', borderRadius: 12 }} /></Modal>
    </div>
  )
}
