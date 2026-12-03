import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import api from '../utils/api'
import Icon from '../components/Icon'
import LocationInput from '../components/LocationInput'
import MapView from '../components/MapView'
import { inr, toLocalInput, estimateFare, errMsg, VEHICLE_ICON } from '../utils/helpers'

const PREFS = [
  { key: 'noSmoking', label: 'No smoking', icon: 'cigOff' },
  { key: 'acRequired', label: 'AC', icon: 'snow' },
  { key: 'femaleOnly', label: 'Women only', icon: 'female' },
  { key: 'petAllowed', label: 'Pets OK', icon: 'paw' },
]

function quickTimes() {
  const now = new Date()
  const in30 = new Date(now.getTime() + 30 * 60000)
  const in60 = new Date(now.getTime() + 60 * 60000)
  const tmr9 = new Date(now); tmr9.setDate(now.getDate() + 1); tmr9.setHours(9, 0, 0, 0)
  const tmr6 = new Date(now); tmr6.setDate(now.getDate() + 1); tmr6.setHours(18, 0, 0, 0)
  return [['In 30 min', in30], ['In 1 hour', in60], ['Tomorrow 9 AM', tmr9], ['Tomorrow 6 PM', tmr6]]
}

export default function PostRide() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const canDrive = ['driver', 'both'].includes(user.role)
  const [role, setRole] = useState(canDrive ? 'driver' : 'rider')
  const [origin, setOrigin] = useState(null)
  const [destination, setDestination] = useState(null)
  const [when, setWhen] = useState(toLocalInput(new Date(Date.now() + 60 * 60000)))
  const [vehicles, setVehicles] = useState(null)
  const [vehicleId, setVehicleId] = useState('')
  const [seats, setSeats] = useState(1)
  const [prefs, setPrefs] = useState({ noSmoking: true, acRequired: false, femaleOnly: false, petAllowed: false })
  const [notes, setNotes] = useState('')
  const [route, setRoute] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    api.get('/vehicles/my').then(r => {
      setVehicles(r.data.vehicles)
      const first = r.data.vehicles.find(v => v.verificationStatus === 'approved') || r.data.vehicles[0]
      if (first) { setVehicleId(first._id); setSeats(Math.min(2, first.availableSeats)) }
    }).catch(() => setVehicles([]))
  }, [])

  const vehicle = vehicles?.find(v => v._id === vehicleId)
  const maxSeats = vehicle?.availableSeats || 4
  const fare = useMemo(() => route ? estimateFare(route.km, role === 'driver' ? vehicle?.type : 'car', role === 'driver' ? seats : 1) : null, [route, role, vehicle, seats])

  const swap = () => { setOrigin(destination); setDestination(origin) }

  const submit = async (e) => {
    e.preventDefault()
    if (!origin || !destination) return toast.error('Choose pickup and drop locations from the suggestions')
    if (new Date(when) < new Date(Date.now() - 5 * 60000)) return toast.error('Departure time must be in the future')
    if (role === 'driver' && !vehicleId) return toast.error('Add a vehicle first')
    setLoading(true)
    try {
      const res = await api.post('/rides', {
        role,
        origin: { address: origin.address, lat: origin.lat, lng: origin.lng, city: origin.city || origin.name },
        destination: { address: destination.address, lat: destination.lat, lng: destination.lng, city: destination.city || destination.name },
        departureTime: new Date(when).toISOString(),
        seatsAvailable: role === 'driver' ? seats : 1,
        vehicle: role === 'driver' ? vehicleId : undefined,
        preferences: prefs,
        notes,
        roadDistance: route?.km,
      })
      toast.success(role === 'driver' ? 'Ride published! Riders can now request seats.' : 'Request posted! We\'ll notify you when a driver joins.')
      navigate(`/rides/${res.data.ride._id}`)
    } catch (err) {
      toast.error(errMsg(err, 'Could not post ride'))
    } finally { setLoading(false) }
  }

  return (
    <div>
      <div className="page-head">
        <div><div className="eyebrow">New trip</div><h1>{role === 'driver' ? 'Offer seats on your ride' : 'Request a ride'}</h1><p>{role === 'driver' ? 'Fill empty seats and split your fuel cost.' : 'Post your route — drivers heading your way can pick you up.'}</p></div>
      </div>

      <div className="split">
        <form className="card card-pad stack" onSubmit={submit} style={{ gap: 18 }}>
          <div className="seg">
            <button type="button" className={role === 'driver' ? 'on' : ''} onClick={() => setRole('driver')}><Icon name="car" size={18} />I'm driving</button>
            <button type="button" className={role === 'rider' ? 'on' : ''} onClick={() => setRole('rider')}><Icon name="user" size={18} />I need a lift</button>
          </div>

          <div>
            <label className="label">Route</label>
            <div style={{ position: 'relative' }} className="stack-sm">
              <LocationInput value={origin} onChange={setOrigin} placeholder="Pickup — area, landmark…" icon="pin" saved={user.savedPlaces || []} />
              <LocationInput value={destination} onChange={setDestination} placeholder="Drop — where to?" icon="flag" saved={user.savedPlaces || []} />
              <button type="button" className="icon-btn bordered" onClick={swap} title="Swap" style={{ position: 'absolute', right: 52, top: 35, width: 32, height: 32, zIndex: 2, borderRadius: 10 }}><Icon name="swap" size={15} /></button>
            </div>
          </div>

          <div>
            <label className="label">When</label>
            <div className="chip-scroll mb-8">
              {quickTimes().map(([l, d]) => <span key={l} className={`chip ${when === toLocalInput(d) ? 'on' : ''}`} onClick={() => setWhen(toLocalInput(d))}>{l}</span>)}
            </div>
            <div className="input-icon"><Icon name="calendar" size={18} /><input className="input" type="datetime-local" value={when} min={toLocalInput(new Date())} onChange={e => setWhen(e.target.value)} required /></div>
          </div>

          {role === 'driver' && (
            <>
              <div>
                <label className="label">Vehicle</label>
                {vehicles === null ? <div className="skeleton" style={{ height: 64 }} />
                  : vehicles.length === 0 ? (
                    <div className="banner warning"><Icon name="car" />You haven't added a vehicle yet.<Link to="/vehicles">Add vehicle</Link></div>
                  ) : (
                    <div className="stack-sm">
                      {vehicles.map(v => (
                        <button type="button" key={v._id} onClick={() => { setVehicleId(v._id); setSeats(s => Math.min(s, v.availableSeats)) }}
                          className="card card-pad-sm row" style={{ textAlign: 'left', cursor: 'pointer', borderWidth: 1.5, borderColor: vehicleId === v._id ? 'var(--primary)' : undefined, background: vehicleId === v._id ? 'var(--primary-soft)' : undefined }}>
                          <span style={{ fontSize: '1.6rem' }}>{VEHICLE_ICON[v.type]}</span>
                          <div className="grow"><div className="bold small">{v.brand} {v.model}</div><div className="tiny faint">{v.plateNumber} · {v.availableSeats} rider seats{v.acAvailable ? ' · AC' : ''}</div></div>
                          {v.verificationStatus !== 'approved' && <span className="pill pill-warning">{v.verificationStatus}</span>}
                          {vehicleId === v._id && <Icon name="check" size={18} style={{ color: 'var(--primary)' }} />}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
              <div className="between">
                <div><div className="label" style={{ marginBottom: 0 }}>Seats to offer</div><div className="tiny faint">Max {maxSeats} for this vehicle</div></div>
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="icon-btn bordered" onClick={() => setSeats(s => Math.max(1, s - 1))} disabled={seats <= 1}>−</button>
                  <span className="bold" style={{ width: 28, textAlign: 'center', fontSize: '1.2rem' }}>{seats}</span>
                  <button type="button" className="icon-btn bordered" onClick={() => setSeats(s => Math.min(maxSeats, s + 1))} disabled={seats >= maxSeats}><Icon name="plus" size={16} /></button>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="label">Preferences</label>
            <div className="chips">
              {PREFS.filter(p => p.key !== 'femaleOnly' || user.gender === 'female').map(p => (
                <span key={p.key} className={`chip ${prefs[p.key] ? 'on' : ''}`} onClick={() => setPrefs({ ...prefs, [p.key]: !prefs[p.key] })}><Icon name={p.icon} size={15} />{p.label}</span>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Note for co-travellers <span className="faint">(optional)</span></label>
            <textarea className="input" maxLength={300} value={notes} onChange={e => setNotes(e.target.value)} placeholder={role === 'driver' ? 'e.g. Pickup near the metro gate, small luggage only' : 'e.g. I have one backpack, flexible by 15 min'} style={{ minHeight: 72 }} />
          </div>

          {fare && (
            <div className="soft-card card-pad-sm">
              <div className="between small muted mb-8"><span>{route.km.toFixed(1)} km · ~{Math.round(route.minutes)} min drive</span><span>Full fare {inr(fare.total)}</span></div>
              <div className="between">
                <div><div className="tiny faint bold">EACH PERSON PAYS</div><div style={{ fontSize: '1.7rem', fontWeight: 800, letterSpacing: '-0.03em' }}>{inr(fare.perPerson)}</div></div>
                <span className="pill pill-success" style={{ height: 30, fontSize: '0.8rem' }}><Icon name="sparkles" size={14} />Save {inr(fare.savings)}</span>
              </div>
            </div>
          )}

          <button className="btn btn-grad btn-lg btn-block" disabled={loading || (role === 'driver' && !vehicles?.length)}>
            {loading ? <span className="spinner" /> : <><Icon name={role === 'driver' ? 'car' : 'send'} size={18} />{role === 'driver' ? 'Publish ride' : 'Post request'}</>}
          </button>
        </form>

        <div className="card map-card" style={{ position: 'sticky', top: 76 }}>
          <div className="map-overlay">
            <span className="glass"><span className="live-dot" />{origin && destination ? 'Route preview' : 'Pick two places'}</span>
            {route && <span className="glass">{route.km.toFixed(1)} km</span>}
          </div>
          <MapView origin={origin} destination={destination} onRoute={setRoute} height="min(560px, 60vh)" />
        </div>
      </div>
    </div>
  )
}
