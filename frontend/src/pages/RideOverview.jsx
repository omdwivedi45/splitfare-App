import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { useAuth } from '../utils/AuthContext'
import Icon from '../components/Icon'
import MapView from '../components/MapView'
import RideCard, { Seats, placeName } from '../components/RideCard'
import { EventArt } from '../components/Art'
import { BackButton } from '../components/Screen'
import { Avatar, Loader, Stars } from '../components/ui'
import { inr, fmtTime, errMsg, shareLink, routeTitle } from '../utils/helpers'

const longDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })

function BigCountdown({ to }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const s = Math.max(0, Math.floor((new Date(to) - now) / 1000))
  const parts = [[Math.floor(s / 3600), 'hours'], [Math.floor(s / 60) % 60, 'minutes'], [s % 60, 'seconds']]
  return (
    <div className="ev-count">
      {parts.map(([n, l], i) => (
        <div key={l} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
          {i > 0 && <i>:</i>}
          <div><b>{String(n).padStart(2, '0')}</b><small>{l}</small></div>
        </div>
      ))}
    </div>
  )
}

const likedRides = () => { try { return JSON.parse(localStorage.getItem('sf_liked')) || [] } catch { return [] } }

export default function RideOverview() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [ride, setRide] = useState(null)
  const [tab, setTab] = useState('details')
  const [reviews, setReviews] = useState(null)
  const [others, setOthers] = useState([])
  const [liked, setLiked] = useState(() => likedRides().includes(id))

  useEffect(() => {
    setRide(null)
    api.get(`/rides/${id}`).then(r => setRide(r.data.ride)).catch(err => { toast.error(errMsg(err, 'Ride not found')); navigate('/find') })
  }, [id])

  useEffect(() => {
    if (!ride) return
    api.get(`/users/${ride.postedBy._id}`).then(r => setReviews(r.data.reviews)).catch(() => setReviews([]))
    api.get('/rides/find', { params: { originLat: ride.origin.lat, originLng: ride.origin.lng, destLat: ride.destination.lat, destLng: ride.destination.lng, role: ride.role === 'driver' ? 'rider' : 'driver', departureTime: ride.departureTime, maxDistance: 5, windowHours: 12 } })
      .then(r => setOthers(r.data.matches.filter(m => m.ride._id !== id).slice(0, 4))).catch(() => {})
  }, [ride?._id])

  if (!ride) return <Loader />
  // People already on the ride go straight to the screen where they manage it
  const involved = ride.viewer?.isOwner || ride.viewer?.myMatch
  if (involved || user.role === 'admin') return <Navigate to={`/rides/${id}/carpool`} replace />

  const p = ride.postedBy
  const seatsLeft = Math.max(0, ride.seatsAvailable - ride.seatsBooked)
  const open = ride.status === 'posted' && seatsLeft > 0
  const dep = new Date(ride.departureTime)
  const carpool = `/rides/${id}/carpool`

  const like = () => {
    const next = liked ? likedRides().filter(x => x !== id) : [...likedRides(), id]
    localStorage.setItem('sf_liked', JSON.stringify(next))
    setLiked(!liked)
  }
  const invite = async () => {
    const r = await shareLink({ title: 'SplitFare ride', text: `${routeTitle(ride)} on ${longDate(dep)} at ${fmtTime(dep)}`, url: `${window.location.origin}/rides/${id}` })
    if (r === 'copied') toast.success('Ride link copied')
  }
  const reserve = () => {
    if (ride.role === 'rider') return navigate(carpool)
    navigate(`/rides/${id}/reserve`)
  }

  return (
    <>
      <div className="ev-hero">
        <EventArt />
        <div className="ev-back"><BackButton to="/find" />Ride Details</div>
        <BigCountdown to={ride.departureTime} />
      </div>

      <main className="screen has-cta" style={{ paddingTop: 16 }}>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <h2 className="grow" style={{ fontSize: '1.1rem' }}>{placeName(ride.origin)} → {placeName(ride.destination)}</h2>
          <div className="small bold text-center"><Icon name="rupee" size={15} className="faint" /><div>{inr(ride.farePerPerson)}</div></div>
          <div className="date-badge">{dep.toLocaleDateString('en-IN', { month: 'short' })}<b>{dep.getDate()}</b></div>
        </div>
        <Link to={`/u/${p._id}`} className="row mt-8" style={{ gap: 8 }}><Avatar user={p} size={22} /><span className="tiny faint">{ride.role === 'driver' ? 'Offered' : 'Requested'} by <b style={{ color: 'var(--text)' }}>{p.name}</b></span></Link>

        <div className="ev-line"><Icon name="calendar" size={16} /><div>{longDate(dep)} at {fmtTime(dep)}{ride.estimatedArrival && ` to about ${fmtTime(ride.estimatedArrival)}`}</div></div>
        <div className="ev-line"><Icon name="pin" size={16} /><div>{placeName(ride.origin)}<div className="tiny faint">{ride.origin.address}</div></div></div>

        {ride.role === 'driver' && (
          <>
            <div className="mt-16"><Seats ride={ride} /></div>
            <div className="between tiny mt-8"><span><b>{ride.seatsBooked}</b> <span className="faint">of {ride.seatsAvailable} seats taken</span></span><Link to={carpool} className="faint">See all</Link></div>
          </>
        )}

        <div className="ev-tabs">
          {[['details', 'Details'], ['review', 'Review'], ['carpool', 'Carpooling']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
        </div>

        {tab === 'details' && (
          <div className="mt-16">
            <p className="small muted">{ride.notes || `${p.name} is travelling from ${placeName(ride.origin)} to ${placeName(ride.destination)}. Join the ride and split the fare.`}</p>
            <div className="between mt-16 mb-8">
              <b className="small">About the pickup</b>
              <a className="small bold" style={{ color: 'var(--primary-ink)' }} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${ride.origin.lat},${ride.origin.lng}`}>Get Direction</a>
            </div>
            <div style={{ margin: '0 -18px' }}><MapView origin={ride.origin} destination={ride.destination} height="180px" /></div>
            <div className="small mt-16">{ride.estimatedDistance} km trip distance</div>
            <div className="tiny faint">{ride.destination.address}</div>
          </div>
        )}

        {tab === 'review' && (
          <div className="mt-16">
            <div className="row mb-8"><Stars value={p.rating} /><span className="small faint">{p.ratingCount || 0} ratings</span></div>
            {reviews === null ? <span className="spinner" />
              : reviews.length === 0 ? <p className="small faint">No written reviews yet.</p>
              : reviews.map((r, i) => (
                <div key={i} className="row" style={{ alignItems: 'flex-start', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <Avatar user={r.from} size={32} />
                  <div className="grow"><div className="between"><b className="small">{r.from?.name || 'SplitFare user'}</b><Stars value={r.score} size={12} /></div><div className="small muted">{r.comment}</div></div>
                </div>
              ))}
          </div>
        )}

        {tab === 'carpool' && (
          <div className="stack-sm mt-16">
            <div className="make-pool">
              <span className="grow">Do you have your own car and want to share your seat?</span>
              <Link to={['driver', 'both'].includes(user.role) ? '/post' : '/vehicles'} className="btn btn-primary btn-sm">Create Carpool</Link>
            </div>
            <RideCard ride={ride} to={carpool} action={<Link to={carpool} className="btn btn-thin btn-sm" style={{ minWidth: 76 }}>Join</Link>} />
            {others.map(m => <RideCard key={m.ride._id} ride={m.ride} match={m} to={`/rides/${m.ride._id}`} action={<Link to={`/rides/${m.ride._id}`} className="btn btn-thin btn-sm" style={{ minWidth: 76 }}>Join</Link>} />)}
          </div>
        )}
      </main>

      <div className="cta-bar ev-actions">
        <button className="btn btn-thin btn-lg" onClick={like} aria-pressed={liked}>{liked ? 'Liked ♥' : 'Like'}</button>
        <button className="btn btn-thin btn-lg" onClick={invite}>Invite</button>
        <button className="btn btn-primary btn-lg" disabled={!open} onClick={reserve}>{open ? (ride.role === 'driver' ? 'Reserve Seat' : 'Offer a Lift') : 'Ride Full'}</button>
      </div>
    </>
  )
}
