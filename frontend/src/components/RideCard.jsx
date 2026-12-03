import { Link } from 'react-router-dom'
import Icon from './Icon'
import { Avatar, RouteLine, Stars, StatusPill } from './ui'
import { inr, fmtDay, fmtTime, VEHICLE_ICON } from '../utils/helpers'

export default function RideCard({ ride, match, action, showStatus = false, to }) {
  const p = ride.postedBy || {}
  const seatsLeft = Math.max(0, (ride.seatsAvailable || 0) - (ride.seatsBooked || 0))
  const body = (
    <>
      <div className="row">
        <Avatar user={p} size={42} />
        <div className="grow">
          <div className="row" style={{ gap: 6 }}>
            <span className="bold truncate">{p.name || 'You'}</span>
            {p.verificationStatus === 'approved' && <span className="verified"><Icon name="shield" size={14} /></span>}
          </div>
          <div className="row tiny faint" style={{ gap: 8 }}>
            <Stars value={p.rating} size={12} />
            <span>· {p.totalRides || 0} rides</span>
          </div>
        </div>
        {match?.routeMatch != null
          ? <div className="match-ring" style={{ '--p': match.routeMatch }} title="Match score"><span>{match.routeMatch}%</span></div>
          : showStatus ? <StatusPill status={ride.status} />
          : <span className={`pill ${ride.role === 'driver' ? 'pill-primary' : 'pill-accent'}`}>{ride.role === 'driver' ? 'Offering' : 'Needs lift'}</span>}
      </div>

      <RouteLine origin={ride.origin} destination={ride.destination} />

      <div className="meta">
        <span><Icon name="calendar" size={14} />{fmtDay(ride.departureTime)}, {fmtTime(ride.departureTime)}</span>
        {ride.estimatedDistance != null && <span><Icon name="route" size={14} />{ride.estimatedDistance} km</span>}
        {ride.role === 'driver' && <span><Icon name="users" size={14} />{seatsLeft} seat{seatsLeft === 1 ? '' : 's'} left</span>}
        {ride.vehicle && <span>{VEHICLE_ICON[ride.vehicle.type] || '🚗'} {ride.vehicle.brand} {ride.vehicle.model}</span>}
        {match?.originDist != null && <span><Icon name="pin" size={14} />{match.originDist.toFixed(1)} km from you</span>}
        {ride.preferences?.femaleOnly && <span style={{ color: 'var(--accent)' }}><Icon name="female" size={14} />Women only</span>}
        {ride.preferences?.acRequired && <span><Icon name="snow" size={14} />AC</span>}
      </div>

      <div className="between" style={{ paddingTop: 12, borderTop: '1px solid var(--border)' }}>
        <div>
          <div className="tiny faint bold" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>Per person</div>
          <div className="fare">{inr(ride.farePerPerson)}</div>
        </div>
        {action || <span className="btn btn-soft btn-sm">View <Icon name="chevronRight" size={16} /></span>}
      </div>
    </>
  )
  return to
    ? <Link to={to} className="card hoverable ride-card">{body}</Link>
    : <div className="card ride-card">{body}</div>
}
