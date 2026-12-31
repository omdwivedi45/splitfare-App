import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../utils/api'
import Icon from '../components/Icon'
import MapView from '../components/MapView'
import { ScreenHead } from '../components/Screen'
import { Avatar, Loader } from '../components/ui'
import { inr, fmtTime, errMsg } from '../utils/helpers'

export default function Reserve() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [ride, setRide] = useState(null)
  const [seats, setSeats] = useState(1)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.get(`/rides/${id}`).then(r => setRide(r.data.ride)).catch(err => { toast.error(errMsg(err, 'Ride not found')); navigate('/find') })
  }, [id])

  if (!ride) return <Loader />
  const p = ride.postedBy
  const left = Math.max(0, ride.seatsAvailable - ride.seatsBooked)
  const canBook = ride.role === 'driver' && ride.status === 'posted' && left > 0 && !ride.viewer?.isOwner && !ride.viewer?.myMatch

  const send = async () => {
    setBusy(true)
    try {
      await api.post(`/rides/${id}/request`, { seats })
      toast.success('Request sent!')
      navigate(`/rides/${id}/carpool`, { replace: true })
    } catch (err) { toast.error(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <div className="violet">
      <ScreenHead title="Reservation Request" right={<span />} />
      <main className="screen" style={{ padding: '6px 24px 28px' }}>
        <div style={{ borderRadius: 16, overflow: 'hidden' }}>
          <MapView origin={ride.origin} destination={ride.destination} height="140px" clean cars={[ride.origin]} />
        </div>

        <div className="small faint" style={{ margin: '18px 0 14px' }}>{new Date(ride.departureTime).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        <div className="route-marks" style={{ gridTemplateColumns: '64px 16px minmax(0, 1fr)' }}>
          <b className="tiny">{fmtTime(ride.departureTime)}</b><span className="mk-sq" /><b className="small truncate">{ride.origin.address.split(',')[0]}</b>
          <span /><span className="mk-line" /><div className="divider" style={{ margin: '12px 0' }} />
          <b className="tiny">{ride.estimatedArrival ? fmtTime(ride.estimatedArrival) : ''}</b><span className="mk-tri" /><b className="small truncate">{ride.destination.address.split(',')[0]}</b>
        </div>
        <div className="divider" style={{ margin: '18px 0' }} />

        <div className="bold small mb-16">How many passengers can you take?</div>
        <div className="stepper">
          <button onClick={() => setSeats(s => Math.max(1, s - 1))} disabled={seats <= 1} aria-label="Fewer passengers">−</button>
          <span>{seats}</span>
          <button onClick={() => setSeats(s => Math.min(left, s + 1))} disabled={seats >= left} aria-label="More passengers">+</button>
        </div>
        <div className="between small mt-8"><span className="faint">{left} seat{left === 1 ? '' : 's'} left</span><b>Total {inr(ride.farePerPerson * seats)}</b></div>

        <div className="row mt-24">
          <Avatar user={p} size={40} />
          <div className="grow"><div className="bold small truncate">{p.name}</div><div className="tiny faint"><span style={{ color: '#f5b301' }}>★</span> {(p.rating || 5).toFixed(1)} · {p.ratingCount || 0} ratings</div></div>
          <Link to={`/rides/${id}/carpool`} className="chat-dot" aria-label="Messages"><Icon name="message" size={17} /></Link>
          <Link to={`/u/${p._id}`} className="btn btn-outline btn-sm btn-pill">See profile</Link>
        </div>
        <div className="divider" style={{ margin: '18px 0 24px' }} />

        <button className="btn btn-primary btn-lg btn-block" style={{ height: 54 }} disabled={!canBook || busy} onClick={send}>
          {busy ? <span className="spinner" /> : canBook ? 'RSVP a seat' : ride.viewer?.myMatch ? 'Already requested' : 'Not available'}
        </button>
      </main>
    </div>
  )
}
