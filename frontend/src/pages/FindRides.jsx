import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import api from '../utils/api'
import Icon from '../components/Icon'
import LocationInput from '../components/LocationInput'
import RideCard from '../components/RideCard'
import { Empty, Skeletons } from '../components/ui'
import DateTimePicker from '../components/DateTimePicker'
import { BackButton, useMenu } from '../components/Screen'
import { toLocalInput, errMsg } from '../utils/helpers'

const DAY_CHIPS = () => {
  const d0 = new Date(); const d1 = new Date(); d1.setDate(d0.getDate() + 1); const d2 = new Date(); d2.setDate(d0.getDate() + 2)
  const iso = d => toLocalInput(d).slice(0, 10)
  return [['Any day', ''], ['Today', iso(d0)], ['Tomorrow', iso(d1)], [d2.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }), iso(d2)]]
}

export default function FindRides() {
  const { user } = useAuth()
  const canDrive = ['driver', 'both'].includes(user.role)
  const [lookingFor, setLookingFor] = useState('seat') // seat → driver rides; passengers → rider requests
  const preset = useLocation().state // route chosen on the home screen
  const openMenu = useMenu()
  const navigate = useNavigate()
  const [origin, setOrigin] = useState(preset?.origin || null)
  const [destination, setDestination] = useState(preset?.destination || null)
  const [when, setWhen] = useState(preset?.when || toLocalInput(new Date()))
  const [radius, setRadius] = useState(5)
  const [matches, setMatches] = useState(null)   // route-search results
  const [feed, setFeed] = useState(null)         // browse results
  const [q, setQ] = useState('')
  const [day, setDay] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(false)
  const [requested, setRequested] = useState({})

  const wantRole = lookingFor === 'seat' ? 'driver' : 'rider'

  // Browse feed
  useEffect(() => {
    if (matches) return
    let stale = false
    const t = setTimeout(() => {
      api.get('/rides/browse', { params: { q, role: wantRole, date: day, page, limit: 12 } })
        .then(r => { if (stale) return; setFeed(prev => page === 1 ? r.data.rides : [...(prev || []), ...r.data.rides]); setPages(r.data.pages) })
        .catch(() => !stale && setFeed([]))
    }, 300)
    return () => { stale = true; clearTimeout(t) }
  }, [q, day, page, wantRole, matches])

  useEffect(() => { setPage(1) }, [q, day, wantRole])

  const search = async (e) => {
    e?.preventDefault()
    if (!origin || !destination) return toast.error('Pick both locations from the suggestions')
    setLoading(true)
    try {
      const res = await api.get('/rides/find', {
        params: { originLat: origin.lat, originLng: origin.lng, destLat: destination.lat, destLng: destination.lng, role: lookingFor === 'seat' ? 'rider' : 'driver', departureTime: new Date(when).toISOString(), maxDistance: radius, windowHours: 4 },
      })
      setMatches(res.data.matches)
    } catch (err) { toast.error(errMsg(err, 'Search failed')) } finally { setLoading(false) }
  }

  useEffect(() => { if (preset?.origin && preset?.destination) search() }, [])

  const request = async (rideId) => {
    setRequested(r => ({ ...r, [rideId]: 'busy' }))
    try {
      await api.post(`/rides/${rideId}/request`)
      setRequested(r => ({ ...r, [rideId]: 'done' }))
      toast.success('Request sent! You\'ll be notified when they respond.')
    } catch (err) {
      setRequested(r => ({ ...r, [rideId]: undefined }))
      toast.error(errMsg(err))
    }
  }

  const actionFor = (ride) => {
    const st = requested[ride._id]
    const join = () => ride.role === 'driver' ? navigate(`/rides/${ride._id}/reserve`) : request(ride._id)
    return (
      <button className="btn btn-thin btn-sm" style={{ minWidth: 76 }} disabled={!!st} onClick={join}>
        {st === 'busy' ? <span className="spinner" /> : st === 'done' ? 'Requested ✓' : ride.role === 'driver' ? 'Join' : 'Offer lift'}
      </button>
    )
  }

  const list = matches ? matches.map(m => ({ ride: m.ride, match: m })) : (feed || []).map(r => ({ ride: r }))
  const swap = () => { setOrigin(destination); setDestination(origin); setMatches(null) }
  const busy = (matches === null && feed === null) || loading

  return (
    <>
      <header className="screen-head" style={{ gridTemplateColumns: '40px 1fr 40px', alignItems: 'start', boxShadow: 'var(--shadow-sm)' }}>
        <BackButton to="/dashboard" />
        <div className="route-fields">
          <LocationInput value={origin} onChange={setOrigin} placeholder="From" icon="pin" saved={user.savedPlaces || []} />
          <LocationInput value={destination} onChange={setDestination} placeholder="Where to?" icon="flag" saved={user.savedPlaces || []} />
          <button type="button" className="swap-btn" onClick={swap} aria-label="Swap"><Icon name="swap" size={16} style={{ transform: 'rotate(90deg)' }} /></button>
        </div>
        <button type="button" className="icon-btn" onClick={openMenu} aria-label="Menu"><Icon name="menu" /></button>
      </header>

      <main className="screen">
        <h2 style={{ fontSize: '1.2rem', margin: '14px 0 12px' }}>Carpooling</h2>
        {canDrive && (
          <div className="seg mb-8">
            <button type="button" className={lookingFor === 'seat' ? 'on' : ''} onClick={() => { setLookingFor('seat'); setMatches(null) }}>I need a seat</button>
            <button type="button" className={lookingFor === 'passengers' ? 'on' : ''} onClick={() => { setLookingFor('passengers'); setMatches(null) }}>Find passengers</button>
          </div>
        )}
        <div className="row mt-8" style={{ gap: 8 }}>
          <div className="grow"><DateTimePicker value={when} onChange={setWhen} /></div>
          <button type="button" className="btn btn-primary" style={{ height: 46 }} onClick={search} disabled={loading}>Search</button>
        </div>
        <div className="chip-scroll mt-8">
          {[2, 5, 10].map(r => <span key={r} className={`chip ${radius === r ? 'on' : ''}`} style={{ height: 28 }} onClick={() => setRadius(r)}>Within {r} km</span>)}
        </div>

        <div className="between" style={{ margin: '18px 0 12px' }}>
          <div>
            <h2 style={{ fontSize: '1.05rem' }}>{matches ? 'On your route' : DAY_CHIPS().find(([, v]) => v === day)?.[0] === 'Any day' ? 'Upcoming' : DAY_CHIPS().find(([, v]) => v === day)?.[0]}</h2>
            <div className="tiny faint">{busy ? 'Looking for rides…' : `${list.length} ride${list.length === 1 ? '' : 's'} available`}</div>
          </div>
          {matches && <button className="btn btn-ghost btn-sm" onClick={() => setMatches(null)}>Clear search</button>}
        </div>

        {!matches && (
          <>
            <div className="chip-scroll mb-8">
              {DAY_CHIPS().map(([l, v]) => <span key={l} className={`chip ${day === v ? 'on' : ''}`} onClick={() => setDay(v)}>{l}</span>)}
            </div>
            <input className="input mb-16" placeholder="Filter by area or city…" value={q} onChange={e => setQ(e.target.value)} />
          </>
        )}

        {busy ? <div className="stack">{[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 170 }} />)}</div>
          : list.length === 0 ? (
            <Empty icon="search" title={matches ? 'No matches on this route yet' : 'No rides found'}
              text={matches ? 'Try a wider radius or another time, or post your trip so others can find you.' : 'Nothing leaving soon. Post your own trip and get notified when someone joins.'}
              action={<Link to="/post" className="btn btn-primary">Post this trip</Link>} />
          ) : (
            <>
              <div className="stack">
                {list.map(({ ride, match }) => <RideCard key={ride._id} ride={ride} match={match} to={`/rides/${ride._id}`} action={actionFor(ride)} />)}
              </div>
              {!matches && page < pages && <div className="center mt-24"><button className="btn btn-line" onClick={() => setPage(p => p + 1)}>Load more</button></div>}
            </>
          )}
      </main>
    </>
  )
}
