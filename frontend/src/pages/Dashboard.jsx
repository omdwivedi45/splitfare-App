import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import { useSocketEvent } from '../utils/SocketContext'
import api from '../utils/api'
import Icon from '../components/Icon'
import { CarArt } from '../components/Art'
import { Avatar, Empty, RouteLine, Skeletons, StatTile, StatusPill, Stars } from '../components/ui'
import MapView from '../components/MapView'
import LocationInput from '../components/LocationInput'
import { useMenu } from '../components/Screen'
import { inr, fmtDay, fmtTime, firstName, errMsg, routeTitle, getCurrentPosition, reverseGeocode } from '../utils/helpers'

function ActivityChart({ months }) {
  if (months.every(m => !m.spent && !m.earned && !m.rides)) {
    return <div className="empty" style={{ padding: 24 }}><div className="empty-ic"><Icon name="chart" size={26} /></div><p className="small">Your monthly spend, earnings and trips will chart here after your first completed ride.</p></div>
  }
  const max = Math.max(1, ...months.flatMap(m => [m.spent, m.earned]))
  return (
    <div>
      <div className="bars">
        {months.map(m => (
          <div key={m.label} className="bar-col" title={`${m.label}: spent ${inr(m.spent)}, earned ${inr(m.earned)}, ${m.rides} rides`}>
            <div className="bar-pair">
              <div className="bar" style={{ height: `${(m.spent / max) * 100}%`, background: 'var(--primary)' }} />
              <div className="bar" style={{ height: `${(m.earned / max) * 100}%`, background: 'var(--accent)' }} />
            </div>
            <div className="bar-label">{m.label}</div>
          </div>
        ))}
      </div>
      <div className="row small muted mt-16" style={{ gap: 16 }}>
        <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--primary)' }} />Paid</span>
        <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--accent)' }} />Received</span>
        <span style={{ marginLeft: 'auto' }}>{months.reduce((a, m) => a + m.rides, 0)} rides in 6 months</span>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user, refreshUser } = useAuth()
  const [upcoming, setUpcoming] = useState(null)
  const [pending, setPending] = useState([])
  const [insights, setInsights] = useState(null)
  const [busy, setBusy] = useState('')
  const [origin, setOrigin] = useState(null)
  const [destination, setDestination] = useState(null)
  const [route, setRoute] = useState(null)
  const [locating, setLocating] = useState(false)
  const [notice, setNotice] = useState(() => !sessionStorage.getItem('sf_notice'))
  const [nearby, setNearby] = useState([])
  const openMenu = useMenu()
  const navigate = useNavigate()

  const locate = async () => {
    setLocating(true)
    try {
      const { lat, lng } = await getCurrentPosition()
      setOrigin(await reverseGeocode(lat, lng))
    } catch (e) { toast.error(e.message) } finally { setLocating(false) }
  }
  const swap = () => { setOrigin(destination); setDestination(origin) }
  const search = () => {
    if (!origin || !destination) return toast.error('Choose where from and where to')
    navigate('/find', { state: { origin, destination } })
  }

  const load = () => {
    api.get('/rides/browse', { params: { role: 'driver', limit: 6 } }).then(r => setNearby(r.data.rides)).catch(() => {})
    api.get('/rides/upcoming').then(r => setUpcoming(r.data.rides)).catch(() => setUpcoming([]))
    api.get('/matches/pending').then(r => setPending(r.data.pending)).catch(() => {})
    api.get('/users/me/insights').then(r => setInsights(r.data)).catch(() => {})
  }
  useEffect(() => { load(); refreshUser().catch(() => {}) }, [])
  useSocketEvent('notification', () => load())

  const respond = async (rideId, userId, action) => {
    setBusy(`${rideId}${userId}`)
    try {
      await api.post(`/rides/${rideId}/${action}/${userId}`)
      toast.success(action === 'accept' ? 'Co-rider accepted 🤝' : 'Request declined')
      load()
    } catch (err) { toast.error(errMsg(err)) } finally { setBusy('') }
  }

  const next = upcoming?.[0]
  const myMatch = next?.viewer?.myMatch
  const verification = user.verificationStatus === 'approved' ? 'approved' : !user.govIdType ? 'none' : user.verificationStatus
  const isDriver = ['driver', 'both'].includes(user.role)

  const featured = nearby[0]
  const fp = featured?.postedBy

  return (
    <div className="violet">
      <div className="vhome">
        <div className="vhome-map">
          <MapView origin={origin} destination={destination} onRoute={setRoute} height="100%" clean cars={nearby.map(r => r.origin)} />
          <div className="vhome-top">
            <div className="vhome-btns">
              <button className="icon-btn round" onClick={openMenu} aria-label="Menu"><Icon name="menu" /></button>
              <button className="icon-btn round" onClick={() => navigate('/')} aria-label="Back"><Icon name="arrowLeft" /></button>
            </div>
            <div className="route-card">
              <div className="route-marks">
                <span className="mk-sq" /><LocationInput value={origin} onChange={setOrigin} placeholder="Where from?" saved={user.savedPlaces || []} />
                <span className="mk-line" /><div className="divider" />
                <span className="mk-tri" /><LocationInput value={destination} onChange={setDestination} placeholder="Where to?" saved={user.savedPlaces || []} />
              </div>
              <button className="lilac-strip" onClick={search}>
                {route ? <>Fastest route <b>{Math.round(route.minutes)}m ({route.km.toFixed(1)}km)</b> · Find rides ›</> : <>Pick two places to <b>find rides</b></>}
              </button>
            </div>
          </div>
          <div className="vhome-bottom">
            <button className="icon-btn round" onClick={locate} aria-label="Use my location">{locating ? <span className="spinner" /> : <Icon name="crosshair" />}</button>
            {notice && (
              <div className="vtoast"><Icon name="shield" size={18} />Every pickup is OTP verified
                <button onClick={() => { sessionStorage.setItem('sf_notice', '1'); setNotice(false) }} aria-label="Dismiss"><Icon name="x" size={16} /></button>
              </div>
            )}
          </div>
        </div>

        <div className="vsheet">
          <div className="handle" />
          {featured ? (
            <>
              <div className="between">
                <Link to={`/rides/${featured._id}`}>
                  <span className="plate">{featured.vehicle?.plateNumber || inr(featured.farePerPerson)}</span>
                  <div className="tiny muted mt-8">{featured.vehicle ? `${featured.vehicle.brand} ${featured.vehicle.model} · ${featured.vehicle.color}` : routeTitle(featured)}</div>
                  <div className="tiny faint">{fmtDay(featured.departureTime)}, {fmtTime(featured.departureTime)} · {inr(featured.farePerPerson)}</div>
                </Link>
                <CarArt width={110} />
              </div>
              <div className="row mt-16">
                <Link to={`/u/${fp._id}`}><Avatar user={fp} size={38} /></Link>
                <div className="grow"><div className="bold small truncate">{fp.name}</div><div className="tiny faint"><span style={{ color: '#f5b301' }}>★</span> {(fp.rating || 5).toFixed(1)} · {fp.ratingCount || 0} ratings</div></div>
                <Link to={`/rides/${featured._id}/carpool`} className="chat-dot" aria-label="Messages"><Icon name="message" size={17} /></Link>
                <Link to={`/rides/${featured._id}/reserve`} className="btn btn-primary btn-sm btn-pill">RSVP a seat</Link>
              </div>
            </>
          ) : (
            <div className="text-center">
              <div className="bold">No rides nearby yet</div>
              <p className="tiny faint mt-8 mb-16">Post your trip and get notified when someone joins.</p>
              <Link to="/post" className="btn btn-primary btn-block btn-pill">{isDriver ? 'Offer seats' : 'Request a ride'}</Link>
            </div>
          )}
        </div>
      </div>

      <div className="screen" style={{ paddingTop: 8 }}>
        {isDriver && featured && <Link to="/post" className="btn btn-line btn-block mb-16">Offer seats</Link>}
        <div className="stack">
      {/* Nudges */}
      {verification === 'none' && <div className="banner info"><Icon name="shield" />Get a verified badge — riders trust verified profiles 3× more.<Link to="/profile?tab=verify">Verify now</Link></div>}
      {verification === 'rejected' && <div className="banner danger"><Icon name="alert" />Your verification was rejected. Please re-submit clear documents.<Link to="/profile?tab=verify">Re-submit</Link></div>}
      {verification === 'pending' && <div className="banner warning"><Icon name="clock" />Your ID verification is under review (usually within 24 hours).</div>}
      {isDriver && !user.upiId && <div className="banner warning"><Icon name="wallet" />Add your UPI ID so riders can pay you directly.<Link to="/profile">Add UPI</Link></div>}

      {/* Stats */}
      <div className="grid g-4">
        <StatTile className="rise rise-1" icon="route" label="Trips completed" value={user.totalRides || 0} tone="primary" />
        <StatTile className="rise rise-2" icon="rupee" label="Money saved" value={inr(user.totalSavings)} tone="success" />
        <StatTile className="rise rise-3" icon="star" label={`Rating · ${user.ratingCount || 0} reviews`} value={(user.rating || 5).toFixed(1)} tone="accent" />
        <StatTile className="rise rise-4" icon="leaf" label="CO₂ avoided" value={`${(user.co2Saved || 0).toFixed(1)} kg`} tone="info" />
      </div>

      <div className="split-r">
        <div className="stack">
          {/* Next trip */}
          <div>
            <div className="section-title">Upcoming trips {upcoming?.length > 0 && <Link to="/rides" className="btn btn-ghost btn-sm">All trips <Icon name="chevronRight" size={16} /></Link>}</div>
            {upcoming === null ? <Skeletons n={1} h={200} />
              : !next ? (
                <div className="card"><Empty icon="calendar" title="No upcoming trips" text="Post where you're going or browse rides that match your route." action={<Link to="/find" className="btn btn-primary">Browse rides</Link>} /></div>
              ) : (
                <div className="stack-sm">
                  <Link to={`/rides/${next._id}`} className="card hoverable card-pad" style={{ display: 'block' }}>
                    <div className="between mb-16">
                      <div className="row" style={{ gap: 8 }}>
                        <span className="pill pill-primary nocap"><Icon name="clock" size={13} />{fmtDay(next.departureTime)} · {fmtTime(next.departureTime)}</span>
                        <StatusPill status={next.status} />
                      </div>
                      <span className="bold" style={{ fontSize: '1.2rem' }}>{inr(next.farePerPerson)}</span>
                    </div>
                    <RouteLine origin={next.origin} destination={next.destination} />
                    <div className="between mt-16" style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                      <div className="row" style={{ gap: 8 }}>
                        {next.viewer?.isOwner
                          ? <><div className="avatar-stack">{next.matches.filter(m => ['accepted', 'completed'].includes(m.status)).slice(0, 4).map(m => <Avatar key={m._id} user={m.user} size={30} />)}</div>
                              <span className="small muted">{next.seatsBooked}/{next.seatsAvailable} seats booked</span></>
                          : <><Avatar user={next.postedBy} size={30} /><span className="small muted">with {firstName(next.postedBy?.name)}</span></>}
                      </div>
                      {myMatch?.otp && !myMatch.boarded && <span className="pill pill-accent"><Icon name="key" size={13} />OTP {myMatch.otp}</span>}
                      {!myMatch?.otp && <span className="small bold" style={{ color: 'var(--primary)' }}>Open <Icon name="chevronRight" size={14} /></span>}
                    </div>
                  </Link>
                  {upcoming.slice(1, 3).map(r => (
                    <Link key={r._id} to={`/rides/${r._id}`} className="card hoverable list-row" style={{ borderRadius: 'var(--radius)' }}>
                      <div className="list-icon tone-primary"><Icon name={r.role === 'driver' ? 'car' : 'user'} /></div>
                      <div className="grow"><div className="bold small truncate">{routeTitle(r)}</div><div className="tiny faint">{fmtDay(r.departureTime)} · {fmtTime(r.departureTime)}</div></div>
                      <StatusPill status={r.status} />
                    </Link>
                  ))}
                </div>
              )}
          </div>

          {/* Activity */}
          <div className="card card-pad">
            <div className="section-title">Your activity <span className="tiny faint">Last 6 months</span></div>
            {insights ? <ActivityChart months={insights.months} /> : <div className="skeleton" style={{ height: 170 }} />}
          </div>
        </div>

        <div className="stack">
          {/* Requests */}
          <div className="card">
            <div className="card-head"><span className="row" style={{ gap: 8 }}><Icon name="users" size={18} />Seat requests</span>{pending.length > 0 && <span className="pill pill-danger">{pending.length} new</span>}</div>
            {pending.length === 0
              ? <div className="empty" style={{ padding: 28 }}><p className="small">No pending requests. When someone asks to join your ride, they'll show up here.</p></div>
              : pending.map(({ ride, match }) => (
                <div key={match._id} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <Link to={`/u/${match.user?._id}`}><Avatar user={match.user} size={40} /></Link>
                  <div className="grow">
                    <div className="row" style={{ gap: 6 }}><span className="bold small">{match.user?.name}</span>{match.user?.verificationStatus === 'approved' && <Icon name="shield" size={13} style={{ color: 'var(--info)' }} />}</div>
                    <div className="tiny faint row" style={{ gap: 6 }}><Stars value={match.user?.rating} size={11} />· {match.user?.totalRides || 0} rides</div>
                    <div className="tiny muted mt-8 truncate">{routeTitle(ride)} · {fmtDay(ride.departureTime)}</div>
                    <div className="row mt-8" style={{ gap: 6 }}>
                      <button className="btn btn-success btn-sm" disabled={busy === `${ride._id}${match.user?._id}`} onClick={() => respond(ride._id, match.user?._id, 'accept')}><Icon name="check" size={15} />Accept</button>
                      <button className="btn btn-ghost btn-sm" disabled={busy === `${ride._id}${match.user?._id}`} onClick={() => respond(ride._id, match.user?._id, 'reject')}>Decline</button>
                    </div>
                  </div>
                </div>
              ))}
          </div>

          {/* Money */}
          <Link to="/payments" className="card hoverable card-pad" style={{ display: 'block' }}>
            <div className="section-title" style={{ marginBottom: 12 }}>Payments <Icon name="chevronRight" size={18} /></div>
            <div className="grid g-2" style={{ gap: 10, gridTemplateColumns: '1fr 1fr' }}>
              <div className="soft-card card-pad-sm"><div className="tiny faint bold">YOU OWE</div><div className="bold" style={{ fontSize: '1.3rem', color: insights?.pendingToPay?.total ? 'var(--warning)' : undefined }}>{inr(insights?.pendingToPay?.total)}</div><div className="tiny faint">{insights?.pendingToPay?.n || 0} pending</div></div>
              <div className="soft-card card-pad-sm"><div className="tiny faint bold">TO RECEIVE</div><div className="bold" style={{ fontSize: '1.3rem', color: insights?.pendingToReceive?.total ? 'var(--success)' : undefined }}>{inr(insights?.pendingToReceive?.total)}</div><div className="tiny faint">{insights?.pendingToReceive?.n || 0} pending</div></div>
            </div>
          </Link>

        </div>
      </div>
        </div>
      </div>
    </div>
  )
}
