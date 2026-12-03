import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import Icon from '../../components/Icon'
import { Avatar, Empty, Skeletons, StatusPill } from '../../components/ui'
import { inr, fmtDateTime, errMsg, downloadCSV, routeTitle } from '../../utils/helpers'

export default function AdminRides() {
  const [rides, setRides] = useState(null)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)

  const load = () => api.get('/admin/rides', { params: { status, page, limit: 20 } })
    .then(r => { setRides(r.data.rides); setPages(r.data.pages); setTotal(r.data.total) }).catch(() => setRides([]))
  useEffect(() => { load() }, [status, page])

  const cancel = async (r) => {
    const reason = prompt('Reason for cancelling this ride (sent to everyone on it):', 'Cancelled by SplitFare safety team')
    if (reason === null) return
    try { await api.post(`/admin/rides/${r._id}/cancel`, { reason }); toast.success('Ride cancelled'); load() } catch (err) { toast.error(errMsg(err)) }
  }

  return (
    <div>
      <div className="page-head">
        <div><div className="eyebrow">Admin</div><h1>Rides <span className="faint" style={{ fontSize: '1.1rem' }}>({total})</span></h1></div>
        <button className="btn btn-outline" disabled={!rides?.length} onClick={() => downloadCSV('splitfare-rides.csv', rides.map(r => ({
          Posted: fmtDateTime(r.createdAt), Departure: fmtDateTime(r.departureTime), By: r.postedBy?.name, Role: r.role, From: r.origin?.address, To: r.destination?.address, Km: r.estimatedDistance, FarePerPerson: r.farePerPerson, Seats: `${r.seatsBooked}/${r.seatsAvailable}`, Status: r.status,
        })))}><Icon name="download" size={16} />Export page</button>
      </div>
      <div className="chip-scroll mb-16">
        {[['', 'All'], ['posted', 'Open'], ['matched', 'Full'], ['in_progress', 'On trip'], ['completed', 'Completed'], ['cancelled', 'Cancelled']].map(([k, l]) => <span key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => { setStatus(k); setPage(1) }}>{l}</span>)}
      </div>
      {rides === null ? <Skeletons n={5} h={56} /> : rides.length === 0 ? <div className="card"><Empty icon="route" title="No rides" /></div> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Route</th><th>Posted by</th><th>Departure</th><th>Seats</th><th>Fare</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rides.map(r => (
                <tr key={r._id}>
                  <td><Link to={`/rides/${r._id}`}><div className="bold">{routeTitle(r)}</div><div className="tiny faint">{r.estimatedDistance} km · {r.role === 'driver' ? 'offer' : 'request'}</div></Link></td>
                  <td><div className="row" style={{ gap: 8 }}><Avatar user={r.postedBy} size={28} /><span className="small">{r.postedBy?.name}</span></div></td>
                  <td className="small">{fmtDateTime(r.departureTime)}</td>
                  <td className="small">{r.seatsBooked}/{r.seatsAvailable}</td>
                  <td className="bold">{inr(r.farePerPerson)}</td>
                  <td><StatusPill status={r.status} /></td>
                  <td style={{ textAlign: 'right' }}>{['posted', 'matched', 'in_progress'].includes(r.status) && <button className="btn btn-danger btn-sm" onClick={() => cancel(r)}>Cancel</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="row mt-16" style={{ justifyContent: 'center' }}>
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><Icon name="chevronLeft" size={16} /></button>
          <span className="small muted">Page {page} of {pages}</span>
          <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}><Icon name="chevronRight" size={16} /></button>
        </div>
      )}
    </div>
  )
}
