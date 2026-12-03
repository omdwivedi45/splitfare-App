import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../utils/AuthContext'
import api from '../utils/api'
import Icon from '../components/Icon'
import LocationInput from '../components/LocationInput'
import RideCard from '../components/RideCard'
import { Empty, Skeletons } from '../components/ui'
import { toLocalInput, errMsg } from '../utils/helpers'

const DAY_CHIPS = () => {
  const d0 = new Date(); const d1 = new Date(); d1.setDate(d0.getDate() + 1); const d2 = new Date(); d2.setDate(d0.getDate() + 2)
  const iso = d => d.toISOString().slice(0, 10)
  return [['Any day', ''], ['Today', iso(d0)], ['Tomorrow', iso(d1)], [d2.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }), iso(d2)]]
}

export default function FindRides() {
  const { user } = useAuth()
  const canDrive = ['driver', 'both'].includes(user.role)
  const [lookingFor, setLookingFor] = useState('seat') // seat → driver rides; passengers → rider requests
  const [origin, setOrigin] = useState(null)
  const [destination, setDestination] = useState(null)
  const [when, setWhen] = useState(toLocalInput(new Date()))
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
    if (st === 'done') return <span className="pill pill-success" style={{ height: 34 }}><Icon name="check" size={14} />Requested</span>
    return (
      <button className="btn btn-primary btn-sm" disabled={st === 'busy'} onClick={(e) => { e.preventDefault(); request(ride._id) }}>
        {st === 'busy' ? <span className="spinner" /> : lookingFor === 'seat' ? 'Request seat' : 'Offer lift'}
      </button>
    )
  }

  const list = matches ? matches.map(m => ({ ride: m.ride, match: m })) : (feed || []).map(r => ({ ride: r }))

  return (
    <div>
      <div className="page-head">
        <div><div className="eyebrow">Discover</div><h1>Find a ride</h1><p>Search your exact route for the best matches, or browse everything leaving soon.</p></div>
        <Link to="/post" className="btn btn-outline"><Icon name="plus" size={17} />Post your own</Link>
      </div>

      <form className="card card-pad mb-24" onSubmit={search}>
        {canDrive && (
          <div className="seg mb-16" style={{ maxWidth: 420 }}>
            <button type="button" className={lookingFor === 'seat' ? 'on' : ''} onClick={() => { setLookingFor('seat'); setMatches(null) }}><Icon name="user" size={17} />I need a seat</button>
            <button type="button" className={lookingFor === 'passengers' ? 'on' : ''} onClick={() => { setLookingFor('passengers'); setMatches(null) }}><Icon name="car" size={17} />Find passengers</button>
          </div>
        )}
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'end' }}>
          <div><label className="label">From</label><LocationInput value={origin} onChange={setOrigin} placeholder="Pickup area" icon="pin" saved={user.savedPlaces || []} /></div>
          <div><label className="label">To</label><LocationInput value={destination} onChange={setDestination} placeholder="Destination" icon="flag" saved={user.savedPlaces || []} /></div>
          <div><label className="label">Around</label><div className="input-icon"><Icon name="clock" size={18} /><input className="input" type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} /></div></div>
          <button className="btn btn-primary btn-lg" disabled={loading} style={{ height: 46 }}>{loading ? <span className="spinner" /> : <><Icon name="search" size={18} />Search route</>}</button>
        </div>
        <div className="row-wrap mt-16 small muted">
          <span>Within</span>
          {[2, 5, 10].map(r => <span key={r} className={`chip ${radius === r ? 'on' : ''}`} style={{ height: 30 }} onClick={() => setRadius(r)}>{r} km</span>)}
          <span>of pickup & drop · ±4 hours</span>
        </div>
      </form>

      {matches ? (
        <div className="between mb-16">
          <div className="section-title" style={{ margin: 0 }}><span className="row" style={{ gap: 8 }}><span className="live-dot" />{matches.length} match{matches.length === 1 ? '' : 'es'} on your route</span></div>
          <button className="btn btn-ghost btn-sm" onClick={() => setMatches(null)}><Icon name="x" size={15} />Clear search</button>
        </div>
      ) : (
        <div className="between mb-16" style={{ flexWrap: 'wrap' }}>
          <div className="chip-scroll">
            {DAY_CHIPS().map(([l, v]) => <span key={l} className={`chip ${day === v ? 'on' : ''}`} onClick={() => setDay(v)}>{l}</span>)}
          </div>
          <div className="input-icon" style={{ minWidth: 220, flex: '0 1 300px' }}>
            <Icon name="search" size={17} />
            <input className="input" style={{ height: 40 }} placeholder="Filter by area or city…" value={q} onChange={e => setQ(e.target.value)} />
          </div>
        </div>
      )}

      {(matches === null && feed === null) || loading ? <div className="grid g-auto">{[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 290 }} />)}</div>
        : list.length === 0 ? (
          <div className="card">
            <Empty icon="search" title={matches ? 'No matches on this route yet' : 'No rides found'}
              text={matches ? 'Try a wider radius or a different time — or post your trip so others can find you.' : 'Nothing leaving soon with these filters. Post your own trip and get notified when someone joins.'}
              action={<Link to="/post" className="btn btn-primary"><Icon name="plus" size={17} />Post this trip</Link>} />
          </div>
        ) : (
          <>
            <div className="grid g-auto">
              {list.map(({ ride, match }) => <RideCard key={ride._id} ride={ride} match={match} to={`/rides/${ride._id}`} action={actionFor(ride)} />)}
            </div>
            {!matches && page < pages && <div className="center mt-24"><button className="btn btn-outline" onClick={() => setPage(p => p + 1)}>Load more</button></div>}
          </>
        )}
    </div>
  )
}
