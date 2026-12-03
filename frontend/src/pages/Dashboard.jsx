import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import { useSocketEvent } from '../utils/SocketContext'
import api from '../utils/api'
import Icon from '../components/Icon'
import { Avatar, Empty, RouteLine, Skeletons, StatTile, StatusPill, Stars } from '../components/ui'
import { inr, fmtDay, fmtTime, countdown, firstName, errMsg, routeTitle } from '../utils/helpers'

function greet() {
  const h = new Date().getHours()
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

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

  const load = () => {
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

  return (
    <div className="stack" style={{ gap: 22 }}>
      {/* Hero */}
      <div className="hero-card card-pad rise" style={{ padding: 'clamp(20px, 4vw, 32px)' }}>
        <div className="small" style={{ opacity: 0.85, fontWeight: 600 }}>{greet()},</div>
        <h1 style={{ fontSize: 'clamp(1.6rem, 4vw, 2.2rem)', color: '#fff', margin: '2px 0 6px' }}>{firstName(user.name)} 👋</h1>
        <p style={{ opacity: 0.9, maxWidth: 460 }}>
          {next ? <>Your next trip is <b>{countdown(next.departureTime)}</b>.</> : 'Where are you headed today? Share a ride and split the cost.'}
        </p>
        <div className="row-wrap mt-16">
          <Link to="/find" className="btn btn-white"><Icon name="search" size={18} />Find a ride</Link>
          <Link to="/post" className="btn btn-glass"><Icon name="plus" size={18} />{isDriver ? 'Offer seats' : 'Request a ride'}</Link>
        </div>
      </div>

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

          {/* Quick links */}
          <div className="card">
            {[
              { to: '/vehicles', icon: 'car', tone: 'primary', t: 'Your vehicles', s: isDriver ? 'Add or manage cars & bikes' : 'Have a vehicle? Start offering seats' },
              { to: '/profile', icon: 'bookmark', tone: 'accent', t: 'Saved places', s: 'Home, work — fill routes in one tap' },
              { to: '/profile?tab=safety', icon: 'shield', tone: 'success', t: 'Safety centre', s: user.emergencyContact?.phone ? `SOS contact: ${user.emergencyContact.name || user.emergencyContact.phone}` : 'Add an emergency contact' },
            ].map(q => (
              <Link key={q.t} to={q.to} className="list-row">
                <div className={`list-icon tone-${q.tone}`}><Icon name={q.icon} /></div>
                <div className="grow"><div className="bold small">{q.t}</div><div className="tiny faint">{q.s}</div></div>
                <Icon name="chevronRight" size={16} className="faint" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
