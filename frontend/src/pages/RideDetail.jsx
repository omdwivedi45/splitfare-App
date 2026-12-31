import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import { useSocket, useSocketEvent } from '../utils/SocketContext'
import api from '../utils/api'
import Icon from '../components/Icon'
import MapView from '../components/MapView'
import ChatPanel from '../components/ChatPanel'
import UpiPayModal from '../components/UpiPayModal'
import RateModal from '../components/RateModal'
import RideCard, { Seats, placeName, dayLine } from '../components/RideCard'
import { ScreenHead } from '../components/Screen'
import { Avatar, Loader, Modal, Stars, Switch, StatusPill } from '../components/ui'
import { inr, fmtDay, fmtTime, countdown, errMsg, firstName, shareLink, getCurrentPosition, routeTitle } from '../utils/helpers'

const STEPS = [['posted', 'Posted'], ['matched', 'Matched'], ['in_progress', 'On trip'], ['completed', 'Done']]

function Progress({ ride }) {
  const hasRiders = ride.matches.some(m => ['accepted', 'completed'].includes(m.status))
  const idx = ride.status === 'completed' ? 3 : ride.status === 'in_progress' ? 2 : hasRiders ? 1 : 0
  return (
    <div className="steps">
      {STEPS.map(([k, l], i) => (
        <div key={k} className={`step ${i < idx || ride.status === 'completed' ? 'done' : i === idx ? 'now' : ''}`}>
          <div className="b">{i < idx || ride.status === 'completed' ? <Icon name="check" size={14} stroke={3} /> : i + 1}</div>{l}
        </div>
      ))}
    </div>
  )
}

function Countdown({ to }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const s = Math.floor((new Date(to) - now) / 1000)
  if (s <= 0 || s >= 100 * 3600) return null
  const parts = [[Math.floor(s / 3600), 'hours'], [Math.floor(s / 60) % 60, 'mins'], [s % 60, 'secs']]
  return <div className="count-strip">{parts.map(([n, l]) => <div key={l}><b>{String(n).padStart(2, '0')}</b><small>{l}</small></div>)}</div>
}

export default function RideDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const { emit, connected } = useSocket()
  const navigate = useNavigate()
  const [ride, setRide] = useState(null)
  const [payments, setPayments] = useState([])
  const [busy, setBusy] = useState('')
  const [payOpen, setPayOpen] = useState(false)
  const [rateOpen, setRateOpen] = useState(false)
  const [otpFor, setOtpFor] = useState(null)
  const [otp, setOtp] = useState('')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [live, setLive] = useState({})
  const [sharing, setSharing] = useState(false)
  const [suggestions, setSuggestions] = useState(null)
  const [tab, setTab] = useState('details')
  const watchId = useRef(null)

  const load = useCallback(() => api.get(`/rides/${id}`)
    .then(r => setRide(r.data.ride))
    .catch(err => { toast.error(errMsg(err, 'Ride not found')); navigate('/rides') }), [id])
  const loadPayments = useCallback(() => api.get(`/payments/for-ride/${id}`).then(r => setPayments(r.data.payments)).catch(() => {}), [id])

  useEffect(() => { load(); loadPayments() }, [load, loadPayments])

  const v = ride?.viewer || {}
  const myMatch = v.myMatch
  const accepted = ride?.matches.filter(m => ['accepted', 'completed'].includes(m.status)) || []
  const pendingReqs = ride?.matches.filter(m => m.status === 'pending') || []
  const driverSide = ride && (ride.role === 'driver' ? v.isOwner : myMatch?.status === 'accepted')

  // Live room
  useEffect(() => {
    if (!ride || !v.isParticipant || !connected) return
    emit('join_ride_room', { rideId: id })
    return () => emit('leave_ride_room', { rideId: id })
  }, [ride?._id, v.isParticipant, connected])

  useSocketEvent('ride_updated', (d) => { if (String(d.rideId) === id) { load(); loadPayments() } })
  useSocketEvent('notification', (n) => { if (n.link?.includes(id) || n.type?.startsWith('payment')) { load(); loadPayments() } })
  useSocketEvent('location_update', (d) => {
    const who = d.userId === String(ride?.postedBy?._id) ? ride?.postedBy : accepted.find(m => String(m.user?._id) === d.userId)?.user
    setLive(l => ({ ...l, [d.userId]: { lat: d.lat, lng: d.lng, name: who ? firstName(who.name) : 'Co-traveller' } }))
  })

  // Suggestions for an open request/offer I posted
  useEffect(() => {
    if (!ride || !v.isOwner || ride.status !== 'posted') return
    api.get('/rides/find', { params: { originLat: ride.origin.lat, originLng: ride.origin.lng, destLat: ride.destination.lat, destLng: ride.destination.lng, role: ride.role, departureTime: ride.departureTime, maxDistance: 5, windowHours: 3 } })
      .then(r => setSuggestions(r.data.matches.slice(0, 4))).catch(() => {})
  }, [ride?._id, ride?.status])

  // Stop GPS when leaving the page
  useEffect(() => () => { if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current) }, [])
  useEffect(() => { if (ride && ride.status !== 'in_progress' && sharing) stopSharing() }, [ride?.status])

  const act = async (key, fn, success) => {
    setBusy(key)
    try { await fn(); if (success) toast.success(success); await load(); loadPayments() }
    catch (err) { toast.error(errMsg(err)) }
    finally { setBusy('') }
  }

  const startSharing = () => {
    if (!navigator.geolocation) return toast.error('Location not supported on this device')
    watchId.current = navigator.geolocation.watchPosition(
      p => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude }
        emit('update_location', { ...pos, rideId: id })
        setLive(l => ({ ...l, [user._id]: { ...pos, name: 'You' } }))
      },
      () => { toast.error('Location permission denied'); stopSharing() },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    )
    setSharing(true)
    toast.success('Sharing live location with co-travellers')
  }
  const stopSharing = () => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current)
    watchId.current = null
    setSharing(false)
  }

  const share = async () => {
    const url = `${window.location.origin}/rides/${id}`
    const text = `I'm travelling ${routeTitle(ride)} on ${fmtDay(ride.departureTime)} at ${fmtTime(ride.departureTime)} via SplitFare.`
    const r = await shareLink({ title: 'My SplitFare trip', text, url })
    if (r === 'copied') toast.success('Trip link copied')
  }

  const sos = async () => {
    if (!confirm('Send an SOS alert to the SplitFare safety team and your co-travellers?')) return
    let pos = {}
    try { pos = await getCurrentPosition() } catch { /* send without location */ }
    try {
      const r = await api.post(`/rides/${id}/sos`, pos)
      toast.success(r.data.message, { duration: 6000 })
      const ec = r.data.emergencyContact
      if (ec?.phone && confirm(`Call your emergency contact ${ec.name || ''} (${ec.phone}) now?`)) window.location.href = `tel:${ec.phone}`
      else if (!ec?.phone && confirm('No emergency contact saved. Call 112 (national emergency) now?')) window.location.href = 'tel:112'
    } catch (err) { toast.error(errMsg(err)) }
  }

  const verifyOtp = () => act('otp', async () => {
    await api.post(`/rides/${id}/board/${otpFor}`, { otp })
    setOtpFor(null); setOtp('')
  }, 'Boarding verified ✅')

  if (!ride) return <Loader />

  const p = ride.postedBy
  const seatsLeft = ride.seatsAvailable - ride.seatsBooked
  const myPayment = payments.find(x => String(x.payer?._id) === String(user._id))
  const incoming = payments.filter(x => String(x.receiver?._id) === String(user._id))
  const toRate = ride.status === 'completed' && v.isParticipant
    ? [p, ...accepted.map(m => m.user)].filter(u => u && String(u._id) !== String(user._id) && !v.hasRated.includes(String(u._id)))
    : []
  const canRequest = !v.isOwner && !myMatch && user.role !== 'admin' && ride.status === 'posted' && seatsLeft > 0
    && (ride.role === 'driver' || ['driver', 'both'].includes(user.role))
  const showChat = v.isParticipant && ride.status !== 'cancelled'
  const holdsOtp = myMatch?.otp || (v.isOwner && ride.role === 'rider' && accepted[0]?.otp)
  const otpValue = myMatch?.otp || accepted[0]?.otp
  const boarded = ride.role === 'driver' ? myMatch?.boarded : accepted[0]?.boarded
  const phoneOf = (u) => v.isParticipant && u?.phone

  const level = (p.totalRides || 0) >= 50 ? 'Eco warrior' : (p.totalRides || 0) >= 10 ? 'Regular' : 'New member'
  const upcomingTrip = ['posted', 'matched'].includes(ride.status)
  const prefs = [
    ride.preferences?.noSmoking && 'No smoking', ride.preferences?.acRequired && 'AC',
    ride.preferences?.femaleOnly && 'Women only', ride.preferences?.petAllowed && 'Pets OK',
  ].filter(Boolean)

  return (
    <>
      <ScreenHead title="Carpooling" />
      <main className={`screen ${canRequest ? 'has-cta' : ''}`} style={{ paddingTop: 0 }}>
        <div className="pool-head">
          <div className="between">
            <Link to={`/u/${p._id}`} className="row grow" style={{ gap: 10 }}><Avatar user={p} size={34} /><b className="small truncate">{p.name}{v.isOwner ? ' (you)' : ''}</b></Link>
            {showChat && <button type="button" className="icon-btn" onClick={() => setTab('chat')} aria-label="Open chat"><Icon name="message" /></button>}
          </div>
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div className="grow">
              <div className="dep-label">Departure</div>
              <div className="truncate bold" style={{ fontSize: '1.15rem', color: 'var(--primary-ink)' }}>{placeName(ride.origin)}</div>
              <div className="tiny muted truncate">to {placeName(ride.destination)}</div>
              <div className="small bold mt-8">{dayLine(ride.departureTime)} &nbsp; {fmtTime(ride.departureTime)}</div>
            </div>
            <div className="pool-price"><b>{inr(ride.farePerPerson)}</b><small>per seat</small><div className="mt-8"><StatusPill status={ride.status} /></div></div>
          </div>
          {ride.role === 'driver' && <div className="between mt-8"><span className="tiny muted">{seatsLeft} seat{seatsLeft === 1 ? ' is' : 's are'} available</span><Seats ride={ride} /></div>}
        </div>

        <h3 style={{ fontSize: '.9rem', margin: '16px 0 6px' }}>About Carpool</h3>
        <p className="small muted">{ride.notes || `${firstName(p.name)} is travelling ${routeTitle(ride)}. Share the ride and split the fare.`}</p>

        {showChat && [p, ...accepted.map(m => m.user)].filter(u => u && String(u._id) !== String(user._id)).length > 0 && (
          <>
            <h3 style={{ fontSize: '.9rem', margin: '18px 0 4px' }}>Message with member</h3>
            {[p, ...accepted.map(m => m.user)].filter(u => u && String(u._id) !== String(user._id)).map(u => (
              <button key={u._id} type="button" className="member plain-btn" style={{ width: '100%', display: 'flex' }} onClick={() => setTab('chat')}>
                <Avatar user={u} size={34} /><span className="grow" style={{ textAlign: 'left' }}>{u.name}</span><Icon name="message" size={18} className="faint" />
              </button>
            ))}
          </>
        )}

        {!v.isOwner && user.role !== 'admin' && (
          <div className="between" style={{ padding: '18px 0' }}>
            <b className="small">Propose yourself as a driver</b>
            <Switch checked={false} onChange={() => navigate(['driver', 'both'].includes(user.role) ? '/post' : '/vehicles')} />
          </div>
        )}
        <div className="mb-16" />

        <div className="stack">
          {ride.status === 'cancelled' && <div className="banner danger"><Icon name="x" />This ride was cancelled{ride.cancelReason ? `: ${ride.cancelReason}` : '.'}</div>}

          {myMatch?.status === 'pending' && (
            <div className="stack-sm">
              <div className="banner warning"><Icon name="clock" />Waiting for {firstName(p.name)} to accept your request.</div>
              <button className="btn btn-ghost btn-block" disabled={busy === 'leave'} onClick={() => act('leave', () => api.post(`/rides/${id}/leave`), 'Request withdrawn')}>Withdraw request</button>
            </div>
          )}
          {myMatch?.status === 'rejected' && <div className="banner danger"><Icon name="x" />Your request wasn't accepted this time.<Link to="/find">Find another</Link></div>}

          {holdsOtp && ['posted', 'matched', 'in_progress'].includes(ride.status) && (
            <div className="phone-box text-center" style={{ marginBottom: 0 }}>
              <div className="small bold">{boarded ? 'Boarding verified ✅' : 'Your boarding OTP'}</div>
              {!boarded && <div className="otp mt-8" style={{ justifyContent: 'center' }}>{String(otpValue).split('').map((d, i) => <span key={i}>{d}</span>)}</div>}
              <div className="tiny faint mt-8">{boarded ? 'Enjoy your ride!' : 'Share this code with the driver only at pickup.'}</div>
            </div>
          )}

          {v.canManage && ['posted', 'matched', 'in_progress'].includes(ride.status) && (
            <div className="stack-sm">
              {upcomingTrip && (
                <button className="btn btn-primary btn-lg btn-block" disabled={!accepted.length || busy === 'start'} onClick={() => act('start', () => api.post(`/rides/${id}/start`), 'Ride started. Drive safe! 🚗')}>
                  {busy === 'start' ? <span className="spinner" /> : 'Start ride'}
                </button>
              )}
              {upcomingTrip && !accepted.length && <div className="tiny faint text-center">Accept at least one co-traveller to start.</div>}
              {ride.status === 'in_progress' && (
                <button className="btn btn-primary btn-lg btn-block" disabled={busy === 'done'} onClick={() => act('done', () => api.post(`/rides/${id}/complete`), 'Trip completed 🎉')}>
                  {busy === 'done' ? <span className="spinner" /> : 'Complete ride'}
                </button>
              )}
              {v.isOwner && upcomingTrip && <button className="btn btn-danger btn-block" onClick={() => setCancelOpen(true)}>Cancel ride</button>}
            </div>
          )}

          {myMatch?.status === 'accepted' && upcomingTrip && (
            <button className="btn btn-ghost btn-block" disabled={busy === 'leave'} onClick={() => confirm('Leave this ride? Your seat will be released.') && act('leave', () => api.post(`/rides/${id}/leave`), 'You left the ride')}>
              Leave this ride
            </button>
          )}

          {myPayment && myPayment.status !== 'failed' && (
            <div className="card card-pad-sm">
              <div className="between">
                <div><div className="tiny faint bold">YOUR SHARE</div><div className="bold" style={{ fontSize: '1.4rem' }}>{inr(myPayment.amount)}</div></div>
                <StatusPill status={myPayment.status} kind="pay" />
              </div>
              {myPayment.status !== 'paid' && (
                <button className="btn btn-primary btn-block mt-16" onClick={() => setPayOpen(true)}>
                  {myPayment.status === 'pending_confirmation' ? 'View payment' : `Pay ${firstName(myPayment.receiver?.name)} via UPI`}
                </button>
              )}
            </div>
          )}

          {incoming.length > 0 && (
            <div className="card">
              <div className="card-head"><span>Collections</span><span className="small muted">{inr(incoming.filter(x => x.status === 'paid').reduce((a, x) => a + x.amount, 0))} / {inr(incoming.filter(x => x.status !== 'failed').reduce((a, x) => a + x.amount, 0))}</span></div>
              {incoming.filter(x => x.status !== 'failed').map(pm => (
                <div key={pm._id} className="list-row" style={{ flexWrap: 'wrap' }}>
                  <Avatar user={pm.payer} size={36} />
                  <div className="grow"><div className="bold small">{pm.payer?.name}</div><div className="tiny faint">{inr(pm.amount)}{pm.upiTxnId ? ` · UTR ${pm.upiTxnId}` : ''}</div></div>
                  {pm.status === 'paid' ? <StatusPill status="paid" kind="pay" /> : (
                    <div className="row" style={{ gap: 6 }}>
                      {pm.status === 'pending_confirmation' && <button className="btn btn-success btn-sm" disabled={busy === pm._id} onClick={() => act(pm._id, () => api.post(`/payments/confirm/${pm._id}`), 'Payment confirmed')}>Confirm</button>}
                      <button className="btn btn-outline btn-sm" disabled={busy === pm._id} onClick={() => act(pm._id, () => api.post(`/payments/cash/${pm._id}`), 'Marked as cash received')}>Cash</button>
                      {pm.status === 'created' && <button className="btn btn-ghost btn-sm" title="Send reminder" onClick={() => act('rem' + pm._id, () => api.post(`/payments/remind/${pm._id}`), 'Reminder sent')}><Icon name="bell" size={15} /></button>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {toRate.length > 0 && (
            <div className="phone-box" style={{ marginBottom: 0 }}>
              <div className="bold mb-8">How was the trip?</div>
              <p className="small muted mb-16">Rate {toRate.map(u => firstName(u.name)).join(', ')}. It helps everyone ride safer.</p>
              <button className="btn btn-primary btn-block" onClick={() => setRateOpen(true)}>Rate co-travellers</button>
            </div>
          )}
        </div>

        <div className="tabs mt-24" style={{ marginBottom: 6 }}>
          <button className={`tab ${tab === 'details' ? 'on' : ''}`} onClick={() => setTab('details')}>Details</button>
          <button className={`tab ${tab === 'riders' ? 'on' : ''}`} onClick={() => setTab('riders')}>
            {ride.role === 'driver' ? 'Co-riders' : 'Drivers'} <span className="n">{accepted.length}{pendingReqs.length && v.isOwner ? ` +${pendingReqs.length}` : ''}</span>
          </button>
          {showChat && <button className={`tab ${tab === 'chat' ? 'on' : ''}`} onClick={() => setTab('chat')}>Chat</button>}
        </div>

        {tab === 'details' && (
          <div>
            <div className="hero-map mt-16">
              <MapView origin={ride.origin} destination={ride.destination} live={live} height="220px" />
              {ride.status === 'in_progress' && v.isParticipant && (
                <button className="glass" style={{ position: 'absolute', zIndex: 430, top: 10, right: 10, color: sharing ? 'var(--success)' : 'var(--primary-ink)' }} onClick={sharing ? stopSharing : startSharing}>
                  <Icon name="navigation" size={14} />{sharing ? 'Sharing location' : 'Share my location'}
                </button>
              )}
              {upcomingTrip && <Countdown to={ride.departureTime} />}
            </div>
            <button type="button" className="btn btn-line btn-block mt-16" onClick={share}><Icon name="share" size={16} />Share trip</button>
            <h3 style={{ fontSize: '.95rem', margin: '14px 0 10px' }}>{ride.role === 'driver' ? 'Driver Details' : 'Rider Details'}</h3>
            <div className="row">
              <Link to={`/u/${p._id}`}><Avatar user={p} size={44} /></Link>
              <Link to={`/u/${p._id}`} className="grow">
                <div className="bold small">{p.name}{v.isOwner ? ' (you)' : ''}</div>
                <div className="tiny faint">{p.totalRides || 0} trips · View profile</div>
              </Link>
              <Stars value={p.rating} count={p.ratingCount} />
              {!v.isOwner && phoneOf(p) && <a href={`tel:${p.phone}`} className="icon-btn bordered" aria-label="Call"><Icon name="phone" size={18} /></a>}
            </div>
            <div className="info-row mt-8"><span>Level</span><span className="faint">{level}</span></div>
            {p.verificationStatus === 'approved' && <div className="info-row"><span>ID verified</span><Icon name="check" size={16} style={{ color: 'var(--success)' }} /></div>}
            {p.createdAt && <div className="info-row"><span>Member since</span><span className="faint">{new Date(p.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span></div>}
            {ride.vehicle && <div className="info-row"><span>{ride.vehicle.brand} {ride.vehicle.model} · {ride.vehicle.color}</span><span className="mono bold">{ride.vehicle.plateNumber}</span></div>}
            <div className="info-row"><span>Distance</span><span className="faint">{ride.estimatedDistance} km</span></div>
            {ride.estimatedArrival && <div className="info-row"><span>Arrives around</span><span className="faint">{fmtTime(ride.estimatedArrival)}</span></div>}
            {prefs.length > 0 && <div className="info-row"><span>Preferences</span><span className="faint">{prefs.join(', ')}</span></div>}
            {ride.notes && <><h3 style={{ fontSize: '.95rem', margin: '18px 0 6px' }}>About this ride</h3><p className="small muted">{ride.notes}</p></>}
            {ride.status !== 'cancelled' && <div className="mt-24"><Progress ride={ride} /></div>}
          </div>
        )}

        {tab === 'chat' && showChat && <div className="card" style={{ overflow: 'hidden' }}><ChatPanel rideId={id} me={user} /></div>}

        {tab === 'riders' && (
          <div>
            {v.isOwner && pendingReqs.map(m => (
              <div key={m._id} className="list-row" style={{ background: 'var(--primary-soft)', padding: '12px 10px' }}>
                <Link to={`/u/${m.user?._id}`}><Avatar user={m.user} size={40} /></Link>
                <div className="grow">
                  <div className="bold small">{m.user?.name} {m.user?.verificationStatus === 'approved' && <Icon name="shield" size={13} style={{ color: 'var(--info)' }} />}</div>
                  <div className="tiny faint row" style={{ gap: 6 }}><Stars value={m.user?.rating} size={11} />· wants {m.seats > 1 ? `${m.seats} seats` : 'to join'}</div>
                </div>
                <button className="btn btn-success btn-sm" aria-label="Accept" disabled={!!busy || seatsLeft <= 0} onClick={() => act('acc' + m._id, () => api.post(`/rides/${id}/accept/${m.user._id}`), 'Accepted 🤝')}><Icon name="check" size={15} /></button>
                <button className="btn btn-ghost btn-sm" aria-label="Decline" disabled={!!busy} onClick={() => act('rej' + m._id, () => api.post(`/rides/${id}/reject/${m.user._id}`), 'Declined')}><Icon name="x" size={15} /></button>
              </div>
            ))}
            {accepted.length === 0 && !(v.isOwner && pendingReqs.length) && (
              <p className="small faint text-center" style={{ padding: 24 }}>{v.isOwner ? 'No one has joined yet. We’ll notify you the moment someone requests.' : 'No confirmed co-travellers yet.'}</p>
            )}
            {accepted.map(m => {
              const pay = payments.find(x => String(x.payer?._id) === String(m.user?._id))
              const canVerify = driverSide && !m.boarded && m.status === 'accepted' && ['posted', 'matched', 'in_progress'].includes(ride.status)
                && (ride.role === 'driver' || String(m.user?._id) === String(user._id))
              return (
                <div key={m._id} className="list-row" style={{ padding: '12px 0' }}>
                  <Link to={`/u/${m.user?._id}`}><Avatar user={m.user} size={40} /></Link>
                  <div className="grow">
                    <div className="bold small">{m.user?.name}{String(m.user?._id) === String(user._id) && ' (you)'}</div>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                      <Stars value={m.user?.rating} size={11} />
                      {m.seats > 1 && <span className="pill pill-primary" style={{ height: 20 }}>{m.seats} seats</span>}
                      {m.boarded && <span className="pill pill-success" style={{ height: 20 }}>Boarded</span>}
                      {pay && <StatusPill status={pay.status} kind="pay" />}
                    </div>
                  </div>
                  {canVerify && <button className="btn btn-soft btn-sm" onClick={() => { setOtpFor(m.user._id); setOtp('') }}><Icon name="key" size={15} />OTP</button>}
                  {phoneOf(m.user) && String(m.user?._id) !== String(user._id) && <a href={`tel:${m.user.phone}`} className="icon-btn bordered" aria-label="Call"><Icon name="phone" size={17} /></a>}
                </div>
              )
            })}
          </div>
        )}

        {v.isParticipant && ['matched', 'in_progress', 'posted'].includes(ride.status) && (
          <button className="btn btn-danger btn-block mt-24" onClick={sos}><Icon name="alert" size={16} />SOS: alert safety team</button>
        )}

        {suggestions?.length > 0 && (
          <div className="mt-24">
            <div className="section-title">{ride.role === 'rider' ? 'Drivers on your route' : 'Riders looking for this route'}</div>
            <div className="stack">{suggestions.map(m => <RideCard key={m.ride._id} ride={m.ride} match={m} to={`/rides/${m.ride._id}`} />)}</div>
          </div>
        )}
      </main>

      {canRequest && (
        <div className="cta-bar">
          <button className="btn btn-primary btn-lg btn-block" disabled={busy === 'req'} onClick={() => ride.role === 'driver' ? navigate(`/rides/${id}/reserve`) : act('req', () => api.post(`/rides/${id}/request`), 'Request sent!')}>
            {busy === 'req' ? <span className="spinner" /> : ride.role === 'driver' ? 'Join' : 'Offer a lift'}
          </button>
        </div>
      )}

      <UpiPayModal open={payOpen} onClose={() => setPayOpen(false)} paymentId={myPayment?._id} onDone={() => { loadPayments(); load() }} />
      <RateModal open={rateOpen} onClose={() => setRateOpen(false)} rideId={id} people={toRate} onDone={load} />

      <Modal open={!!otpFor} onClose={() => setOtpFor(null)} title="Verify boarding" subtitle="Ask the rider for their 4-digit OTP" width={380}>
        <form onSubmit={e => { e.preventDefault(); verifyOtp() }}>
          <input className="input otp-input mono" inputMode="numeric" autoFocus maxLength={4} placeholder="••••" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))} style={{ height: 60 }} />
          <button className="btn btn-primary btn-lg btn-block mt-16" disabled={otp.length !== 4 || busy === 'otp'}>{busy === 'otp' ? <span className="spinner" /> : 'Verify'}</button>
        </form>
      </Modal>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this ride?" subtitle={accepted.length ? `${accepted.length} confirmed co-traveller(s) will be notified.` : 'Anyone who requested will be notified.'} width={420}>
        <div className="chips mb-16">
          {['Change of plans', 'Vehicle issue', 'Running late', 'Emergency'].map(r => <span key={r} className={`chip ${cancelReason === r ? 'on' : ''}`} onClick={() => setCancelReason(r)}>{r}</span>)}
        </div>
        <input className="input mb-16" placeholder="Or type a reason (optional)" value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
        <div className="row">
          <button className="btn btn-ghost grow" onClick={() => setCancelOpen(false)}>Keep ride</button>
          <button className="btn btn-danger grow" style={{ background: 'var(--danger)', color: '#fff' }} disabled={busy === 'cancel'}
            onClick={() => act('cancel', async () => { await api.post(`/rides/${id}/cancel`, { reason: cancelReason }); setCancelOpen(false) }, 'Ride cancelled')}>
            Cancel ride
          </button>
        </div>
      </Modal>
    </>
  )
}
