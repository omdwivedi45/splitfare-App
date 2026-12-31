import { Link, useNavigate } from 'react-router-dom'
import Icon from './Icon'
import { Avatar, StatusPill } from './ui'
import { inr, fmtTime } from '../utils/helpers'

export const placeName = (p) => p?.address?.split(',')[0] || p?.city || '—'
export const dayLine = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()

export function RouteDots({ origin, destination }) {
  return (
    <div className="dots">
      <div><span className="truncate">{placeName(origin)}</span></div>
      <div><span className="truncate">{placeName(destination)}</span></div>
    </div>
  )
}

/** Booked seats show the co-rider (when the API sends them); free seats show a seat icon. */
export function Seats({ ride }) {
  const total = ride.seatsAvailable || 1
  const booked = ride.seatsBooked || 0
  const people = (ride.matches || []).filter(m => ['accepted', 'completed'].includes(m.status) && m.user?.name)
  return (
    <div className="seats" title={`${Math.max(0, total - booked)} of ${total} seats free`}>
      {Array.from({ length: Math.min(total, 6) }, (_, i) => i < people.length
        ? <Avatar key={i} user={people[i].user} size={26} />
        : <span key={i} className="seat" style={i < booked ? { background: 'var(--navy)', color: '#fff' } : undefined}><Icon name="user" size={13} /></span>)}
    </div>
  )
}

export default function RideCard({ ride, match, action, showStatus = false, to }) {
  const navigate = useNavigate()
  const p = ride.postedBy || {}
  return (
    <div className="pool" onClick={to ? () => navigate(to) : undefined} style={{ cursor: to ? 'pointer' : undefined }}>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <div className="row" style={{ gap: 8 }}>
            <Avatar user={p} size={28} />
            {to ? <Link to={to} className="bold small truncate" onClick={e => e.stopPropagation()}>{p.name || 'You'}</Link> : <span className="bold small truncate">{p.name || 'You'}</span>}
            {p.verificationStatus === 'approved' && <span className="verified"><Icon name="shield" size={13} /></span>}
          </div>
          <div className="dep-label">Departure · ⭐ {(p.rating || 5).toFixed(1)}</div>
          <div className="city truncate">{placeName(ride.origin)}</div>
          <div className="tiny muted truncate">to {placeName(ride.destination)}</div>
          <div className="small bold" style={{ marginTop: 6 }}>{dayLine(ride.departureTime)} &nbsp; {fmtTime(ride.departureTime)}</div>
        </div>
        <div className="pool-price">
          <b>{inr(ride.farePerPerson)}</b><small>per seat</small>
          {showStatus && <div className="mt-8"><StatusPill status={ride.status} /></div>}
          {match?.routeMatch != null && <div className="mt-8"><span className="pill pill-primary">{match.routeMatch}% match</span></div>}
          {ride.role === 'rider' && <div className="mt-8"><span className="pill pill-accent">Needs lift</span></div>}
        </div>
      </div>
      <div className="between mt-8" style={{ minHeight: 30 }}>
        {ride.role === 'driver' ? <Seats ride={ride} /> : <span />}
        {action && <span onClick={e => e.stopPropagation()}>{action}</span>}
      </div>
    </div>
  )
}
