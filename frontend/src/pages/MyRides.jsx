import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../utils/api'
import Icon from '../components/Icon'
import RideCard from '../components/RideCard'
import { Empty } from '../components/ui'

const STATUSES = [['', 'All'], ['posted', 'Open'], ['matched', 'Full'], ['in_progress', 'On trip'], ['completed', 'Completed'], ['cancelled', 'Cancelled']]

export default function MyRides() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'joined' ? 'joined' : 'posted'
  const [status, setStatus] = useState('')
  const [rides, setRides] = useState(null)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [counts, setCounts] = useState({ posted: null, joined: null })

  useEffect(() => {
    Promise.all([api.get('/rides/my?limit=1'), api.get('/rides/joined?limit=1')])
      .then(([a, b]) => setCounts({ posted: a.data.total, joined: b.data.total })).catch(() => {})
  }, [])

  useEffect(() => { setPage(1); setRides(null) }, [tab, status])

  useEffect(() => {
    let stale = false
    api.get(`/rides/${tab === 'joined' ? 'joined' : 'my'}`, { params: { status: status || undefined, page, limit: 12 } })
      .then(r => { if (stale) return; setRides(prev => page === 1 ? r.data.rides : [...(prev || []), ...r.data.rides]); setPages(r.data.pages) })
      .catch(() => !stale && setRides([]))
    return () => { stale = true }
  }, [tab, status, page])

  const myStatus = (ride) => {
    const m = ride.viewer?.myMatch
    if (!m) return null
    const map = { pending: ['warning', 'Request pending'], accepted: ['success', 'Seat confirmed'], rejected: ['danger', 'Declined'], completed: ['neutral', 'Completed'] }
    const [tone, label] = map[m.status] || ['neutral', m.status]
    return <span className={`pill pill-dot pill-${tone}`}>{label}</span>
  }

  return (
    <div>
      <div className="page-head">
        <div><div className="eyebrow">History</div><h1>My trips</h1><p>Rides you've posted and rides you've joined.</p></div>
        <Link to="/post" className="btn btn-primary"><Icon name="plus" size={17} />New trip</Link>
      </div>

      <div className="tabs">
        <button className={`tab ${tab === 'posted' ? 'on' : ''}`} onClick={() => setParams({})}><Icon name="car" size={17} />Posted by me {counts.posted != null && <span className="n">{counts.posted}</span>}</button>
        <button className={`tab ${tab === 'joined' ? 'on' : ''}`} onClick={() => setParams({ tab: 'joined' })}><Icon name="users" size={17} />Joined {counts.joined != null && <span className="n">{counts.joined}</span>}</button>
      </div>

      <div className="chip-scroll mb-24">
        {STATUSES.map(([v, l]) => <span key={v} className={`chip ${status === v ? 'on' : ''}`} onClick={() => setStatus(v)}>{l}</span>)}
      </div>

      {rides === null ? <div className="grid g-auto">{[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 280 }} />)}</div>
        : rides.length === 0 ? (
          <div className="card">
            <Empty icon="route" title={tab === 'joined' ? 'No joined rides yet' : 'You haven\'t posted any rides'}
              text={tab === 'joined' ? 'Find a ride going your way and request a seat.' : 'Offer your empty seats or request a lift.'}
              action={<Link to={tab === 'joined' ? '/find' : '/post'} className="btn btn-primary">{tab === 'joined' ? 'Find a ride' : 'Post a trip'}</Link>} />
          </div>
        ) : (
          <>
            <div className="grid g-auto">
              {rides.map(r => <RideCard key={r._id} ride={r} to={`/rides/${r._id}`} showStatus action={tab === 'joined' ? myStatus(r) : undefined} />)}
            </div>
            {page < pages && <div className="center mt-24"><button className="btn btn-outline" onClick={() => setPage(p => p + 1)}>Load more</button></div>}
          </>
        )}
    </div>
  )
}
