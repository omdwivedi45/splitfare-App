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
import RideCard from '../components/RideCard'
import { Avatar, Loader, Modal, RouteLine, Stars, StatusPill } from '../components/ui'
import { inr, fmtDay, fmtTime, countdown, errMsg, firstName, shareLink, getCurrentPosition, routeTitle, VEHICLE_ICON } from '../utils/helpers'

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
  const [tab, setTab] = useState('riders')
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

  return (
    <div>
      {/* Header */}
      <div className="page-head" style={{ alignItems: 'center' }}>
        <div className="row" style={{ gap: 10, minWidth: 0 }}>
          <button className="icon-btn bordered" onClick={() => navigate(-1)} aria-label="Back"><Icon name="arrowLeft" /></button>
          <div style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 8 }}><StatusPill status={ride.status} /><span className={`pill ${ride.role === 'driver' ? 'pill-primary' : 'pill-accent'}`}>{ride.role === 'driver' ? 'Seats offered' : 'Lift requested'}</span></div>
            <h1 className="truncate" style={{ fontSize: 'clamp(1.3rem, 3vw, 1.8rem)', marginTop: 6 }}>{routeTitle(ride)}</h1>
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-outline btn-sm" onClick={share}><Icon name="share" size={16} />Share</button>
          {v.isParticipant && ['matched', 'in_progress', 'posted'].includes(ride.status) && <button className="btn btn-danger btn-sm" onClick={sos}><Icon name="alert" size={16} />SOS</button>}
        </div>
      </div>

      {ride.status !== 'cancelled' && <div className="card card-pad-sm mb-24"><Progress ride={ride} /></div>}
      {ride.status === 'cancelled' && <div className="banner danger mb-24"><Icon name="x" />This ride was cancelled{ride.cancelReason ? `: ${ride.cancelReason}` : '.'}</div>}

      <div className="split-r">
        {/* ── Left ── */}
        <div className="stack">
          <div className="card map-card">
            <div className="map-overlay">
              <span className="glass">{ride.status === 'in_progress' ? <><span className="live-dot" />Live trip</> : <><Icon name="route" size={14} />{ride.estimatedDistance} km</>}</span>
              {ride.status === 'in_progress' && v.isParticipant && (
                <button className={`glass`} style={{ cursor: 'pointer', color: sharing ? 'var(--success)' : 'var(--primary)' }} onClick={sharing ? stopSharing : startSharing}>
                  <Icon name="navigation" size={14} />{sharing ? 'Sharing location' : 'Share my location'}
                </button>
              )}
            </div>
            <MapView origin={ride.origin} destination={ride.destination} live={live} height="clamp(260px, 42vh, 420px)" />
          </div>

          <div className="card card-pad">
            <div className="between mb-16">
              <div className="row" style={{ gap: 8 }}>
                <span className="pill pill-primary nocap"><Icon name="calendar" size={13} />{fmtDay(ride.departureTime)} · {fmtTime(ride.departureTime)}</span>
                {['posted', 'matched'].includes(ride.status) && <span className="small muted">{countdown(ride.departureTime)}</span>}
              </div>
            </div>
            <RouteLine origin={ride.origin} destination={ride.destination} />
            <div className="grid g-4 mt-24" style={{ gap: 10 }}>
              {[
                ['Per person', inr(ride.farePerPerson), 'rupee'],
                ['Distance', `${ride.estimatedDistance} km`, 'route'],
                ['Arrive ~', ride.estimatedArrival ? fmtTime(ride.estimatedArrival) : '—', 'flag'],
                [ride.role === 'driver' ? 'Seats left' : 'Seats', ride.role === 'driver' ? `${seatsLeft}/${ride.seatsAvailable}` : '1', 'users'],
              ].map(([l, val, ic]) => (
                <div key={l} className="soft-card card-pad-sm"><div className="tiny faint bold row" style={{ gap: 5 }}><Icon name={ic} size={13} />{l}</div><div className="bold" style={{ fontSize: '1.05rem', marginTop: 2 }}>{val}</div></div>
              ))}
            </div>
            {(ride.notes || Object.values(ride.preferences || {}).some(Boolean)) && (
              <div className="mt-16">
                <div className="chips">
                  {ride.preferences?.noSmoking && <span className="pill pill-neutral"><Icon name="cigOff" size={13} />No smoking</span>}
                  {ride.preferences?.acRequired && <span className="pill pill-info"><Icon name="snow" size={13} />AC</span>}
                  {ride.preferences?.femaleOnly && <span className="pill pill-accent"><Icon name="female" size={13} />Women only</span>}
                  {ride.preferences?.petAllowed && <span className="pill pill-success"><Icon name="paw" size={13} />Pets OK</span>}
                </div>
                {ride.notes && <div className="soft-card card-pad-sm mt-16 small"><b>Note:</b> {ride.notes}</div>}
              </div>
            )}
          </div>

          {/* Poster + vehicle */}
          <div className="card">
            <div className="list-row">
              <Link to={`/u/${p._id}`}><Avatar user={p} size={52} /></Link>
              <div className="grow">
                <div className="tiny faint bold">{ride.role === 'driver' ? 'DRIVER' : 'RIDER'}{v.isOwner ? ' · YOU' : ''}</div>
                <Link to={`/u/${p._id}`} className="row" style={{ gap: 6 }}><span className="bold">{p.name}</span>{p.verificationStatus === 'approved' && <span className="verified"><Icon name="shield" size={14} />Verified</span>}</Link>
                <div className="row small muted" style={{ gap: 8 }}><Stars value={p.rating} size={13} count={p.ratingCount} /><span>· {p.totalRides || 0} trips</span></div>
              </div>
              {!v.isOwner && phoneOf(p) && <a href={`tel:${p.phone}`} className="icon-btn bordered" aria-label="Call"><Icon name="phone" size={18} /></a>}
            </div>
            {ride.vehicle && (
              <div className="list-row">
                <div className="list-icon tone-primary" style={{ fontSize: '1.5rem' }}>{VEHICLE_ICON[ride.vehicle.type]}</div>
                <div className="grow">
                  <div className="bold">{ride.vehicle.brand} {ride.vehicle.model} <span className="faint small">· {ride.vehicle.color}</span></div>
                  <div className="small muted row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <span className="mono bold" style={{ background: 'var(--surface-2)', padding: '1px 8px', borderRadius: 6 }}>{ride.vehicle.plateNumber}</span>
                    <span style={{ textTransform: 'capitalize' }}>{ride.vehicle.fuelType}</span>{ride.vehicle.acAvailable && <span>· AC</span>}
                  </div>
                </div>
                {ride.vehicle.verificationStatus === 'approved' && <span className="pill pill-success"><Icon name="check" size={12} />Docs verified</span>}
              </div>
            )}
          </div>

          {suggestions?.length > 0 && (
            <div>
              <div className="section-title"><span className="row" style={{ gap: 8 }}><Icon name="sparkles" size={18} style={{ color: 'var(--primary)' }} />{ride.role === 'rider' ? 'Drivers on your route' : 'Riders looking for this route'}</span></div>
              <div className="grid g-2">{suggestions.map(m => <RideCard key={m.ride._id} ride={m.ride} match={m} to={`/rides/${m.ride._id}`} />)}</div>
            </div>
          )}
        </div>

        {/* ── Right: actions (shown first on mobile) ── */}
        <div className="stack ride-actions">
          {/* Viewer-specific primary action */}
          {canRequest && (
            <div className="card card-pad">
              <div className="bold mb-8">{ride.role === 'driver' ? 'Want a seat on this ride?' : 'Can you give this rider a lift?'}</div>
              <p className="small muted mb-16">{firstName(p.name)} will be notified and can accept your request.</p>
              <button className="btn btn-grad btn-lg btn-block" disabled={busy === 'req'} onClick={() => act('req', () => api.post(`/rides/${id}/request`), 'Request sent!')}>
                {busy === 'req' ? <span className="spinner" /> : <>{ride.role === 'driver' ? 'Request seat' : 'Offer a lift'} · {inr(ride.farePerPerson)}</>}
              </button>
            </div>
          )}

          {myMatch?.status === 'pending' && (
            <div className="card card-pad">
              <div className="banner warning mb-16"><Icon name="clock" />Waiting for {firstName(p.name)} to accept your request.</div>
              <button className="btn btn-ghost btn-block" disabled={busy === 'leave'} onClick={() => act('leave', () => api.post(`/rides/${id}/leave`), 'Request withdrawn')}>Withdraw request</button>
            </div>
          )}
          {myMatch?.status === 'rejected' && <div className="banner danger"><Icon name="x" />Your request wasn't accepted this time.<Link to="/find">Find another</Link></div>}

          {/* Boarding OTP */}
          {holdsOtp && ['posted', 'matched', 'in_progress'].includes(ride.status) && (
            <div className="hero-card card-pad" style={{ textAlign: 'center' }}>
              <div className="small bold" style={{ opacity: 0.9 }}>{boarded ? 'Boarding verified ✅' : 'Your boarding OTP'}</div>
              {!boarded && <div className="otp mt-8" style={{ justifyContent: 'center' }}>{String(otpValue).split('').map((d, i) => <span key={i}>{d}</span>)}</div>}
              <div className="tiny mt-8" style={{ opacity: 0.85 }}>{boarded ? 'Enjoy your ride!' : 'Share this code with the driver only at pickup.'}</div>
            </div>
          )}

          {/* Owner / driver controls */}
          {v.canManage && ['posted', 'matched', 'in_progress'].includes(ride.status) && (
            <div className="card card-pad stack-sm">
              <div className="bold">Trip controls</div>
              {['posted', 'matched'].includes(ride.status) && (
                <button className="btn btn-success btn-lg btn-block" disabled={!accepted.length || busy === 'start'} onClick={() => act('start', () => api.post(`/rides/${id}/start`), 'Ride started — drive safe! 🚗')}>
                  {busy === 'start' ? <span className="spinner" /> : <><Icon name="play" size={17} />Start ride</>}
                </button>
              )}
              {['posted', 'matched'].includes(ride.status) && !accepted.length && <div className="tiny faint">Accept at least one co-traveller to start.</div>}
              {ride.status === 'in_progress' && (
                <button className="btn btn-primary btn-lg btn-block" disabled={busy === 'done'} onClick={() => act('done', () => api.post(`/rides/${id}/complete`), 'Trip completed 🎉')}>
                  {busy === 'done' ? <span className="spinner" /> : <><Icon name="flag" size={17} />Complete ride</>}
                </button>
              )}
              {v.isOwner && ['posted', 'matched'].includes(ride.status) && <button className="btn btn-danger btn-block" onClick={() => setCancelOpen(true)}><Icon name="x" size={16} />Cancel ride</button>}
            </div>
          )}

          {/* Leave (accepted, before start) */}
          {myMatch?.status === 'accepted' && ['posted', 'matched'].includes(ride.status) && (
            <button className="btn btn-ghost btn-block" disabled={busy === 'leave'} onClick={() => confirm('Leave this ride? Your seat will be released.') && act('leave', () => api.post(`/rides/${id}/leave`), 'You left the ride')}>
              <Icon name="logout" size={16} />Leave this ride
            </button>
          )}

          {/* My payment */}
          {myPayment && myPayment.status !== 'failed' && (
            <div className="card card-pad">
              <div className="between">
                <div><div className="tiny faint bold">YOUR SHARE</div><div className="bold" style={{ fontSize: '1.5rem' }}>{inr(myPayment.amount)}</div></div>
                <StatusPill status={myPayment.status} kind="pay" />
              </div>
              {myPayment.status !== 'paid' && (
                <button className="btn btn-primary btn-block mt-16" onClick={() => setPayOpen(true)}>
                  <Icon name="zap" size={17} />{myPayment.status === 'pending_confirmation' ? 'View payment' : `Pay ${firstName(myPayment.receiver?.name)} via UPI`}
                </button>
              )}
            </div>
          )}

          {/* Incoming payments (driver) */}
          {incoming.length > 0 && (
            <div className="card">
              <div className="card-head"><span className="row" style={{ gap: 8 }}><Icon name="wallet" size={18} />Collections</span><span className="small muted">{inr(incoming.filter(x => x.status === 'paid').reduce((a, x) => a + x.amount, 0))} / {inr(incoming.filter(x => x.status !== 'failed').reduce((a, x) => a + x.amount, 0))}</span></div>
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
            <div className="card card-pad soft-card">
              <div className="bold mb-8">How was the trip?</div>
              <p className="small muted mb-16">Rate {toRate.map(u => firstName(u.name)).join(', ')} — it helps everyone ride safer.</p>
              <button className="btn btn-primary btn-block" onClick={() => setRateOpen(true)}><Icon name="star" size={17} />Rate co-travellers</button>
            </div>
          )}

          {/* People + chat */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="tabs" style={{ margin: 0, padding: '0 12px' }}>
              <button className={`tab ${tab === 'riders' ? 'on' : ''}`} onClick={() => setTab('riders')}>
                <Icon name="users" size={16} />{ride.role === 'driver' ? 'Co-riders' : 'Drivers'} <span className="n">{accepted.length}{pendingReqs.length && v.isOwner ? ` +${pendingReqs.length}` : ''}</span>
              </button>
              {showChat && <button className={`tab ${tab === 'chat' ? 'on' : ''}`} onClick={() => setTab('chat')}><Icon name="message" size={16} />Chat</button>}
            </div>

            {tab === 'chat' && showChat ? <ChatPanel rideId={id} me={user} /> : (
              <div>
                {v.isOwner && pendingReqs.map(m => (
                  <div key={m._id} className="list-row" style={{ background: 'var(--warning-soft)' }}>
                    <Link to={`/u/${m.user?._id}`}><Avatar user={m.user} size={40} /></Link>
                    <div className="grow">
                      <div className="bold small">{m.user?.name} {m.user?.verificationStatus === 'approved' && <Icon name="shield" size={13} style={{ color: 'var(--info)' }} />}</div>
                      <div className="tiny faint row" style={{ gap: 6 }}><Stars value={m.user?.rating} size={11} />· {m.user?.totalRides || 0} trips · wants to join</div>
                    </div>
                    <button className="btn btn-success btn-sm" disabled={!!busy || seatsLeft <= 0} onClick={() => act('acc' + m._id, () => api.post(`/rides/${id}/accept/${m.user._id}`), 'Accepted 🤝')}><Icon name="check" size={15} /></button>
                    <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => act('rej' + m._id, () => api.post(`/rides/${id}/reject/${m.user._id}`), 'Declined')}><Icon name="x" size={15} /></button>
                  </div>
                ))}
                {accepted.length === 0 && !(v.isOwner && pendingReqs.length) && (
                  <div className="empty" style={{ padding: 28 }}><p className="small">{v.isOwner ? 'No one has joined yet. We\'ll notify you the moment someone requests.' : 'No confirmed co-travellers yet.'}</p></div>
                )}
                {accepted.map(m => {
                  const pay = payments.find(x => String(x.payer?._id) === String(m.user?._id))
                  const canVerify = driverSide && !m.boarded && m.status === 'accepted' && ['posted', 'matched', 'in_progress'].includes(ride.status)
                    && (ride.role === 'driver' || String(m.user?._id) === String(user._id))
                  return (
                    <div key={m._id} className="list-row">
                      <Link to={`/u/${m.user?._id}`}><Avatar user={m.user} size={40} /></Link>
                      <div className="grow">
                        <div className="bold small">{m.user?.name}{String(m.user?._id) === String(user._id) && ' (you)'}</div>
                        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                          <Stars value={m.user?.rating} size={11} />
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
          </div>

          {v.isParticipant && (
            <div className="card card-pad-sm row" style={{ gap: 12 }}>
              <div className="list-icon tone-success"><Icon name="shield" /></div>
              <div className="grow small"><div className="bold">Safety first</div><div className="muted tiny">Verify the plate number before boarding. Share your trip with family.</div></div>
              <button className="btn btn-outline btn-sm" onClick={share}><Icon name="share" size={15} /></button>
            </div>
          )}
        </div>
      </div>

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
    </div>
  )
}
