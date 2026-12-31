import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../utils/api'
import Icon from '../components/Icon'
import { ScreenHead } from '../components/Screen'
import { Avatar, Loader, Stars } from '../components/ui'
import { fmtTime } from '../utils/helpers'

const NEXT_DAYS = () => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d })

function Availability({ rides }) {
  const navigate = useNavigate()
  const days = NEXT_DAYS()
  const first = days.find(d => rides.some(r => new Date(r.departureTime).toDateString() === d.toDateString())) || days[0]
  const [day, setDay] = useState(first.toDateString())
  const slots = rides.filter(r => new Date(r.departureTime).toDateString() === day)

  return (
    <>
      <div className="avail-tab">Availability</div>
      <div className="avail-card">
        <div className="between mb-16"><b className="small">RSVP A Seat</b><Icon name="calendar" size={18} className="faint" /></div>
        <div className="day-chips mb-16">
          {days.map(d => (
            <button key={d.toDateString()} className={`day-chip ${d.toDateString() === day ? 'on' : ''}`} onClick={() => setDay(d.toDateString())}>
              {d.toLocaleDateString('en-IN', { weekday: 'short' })}<b>{d.getDate()}</b>
            </button>
          ))}
        </div>
        {slots.length === 0 ? <p className="small faint text-center" style={{ padding: '14px 0' }}>No rides on this day.</p> : (
          <div className="slots">
            {slots.map(r => <button key={r._id} className="slot" disabled={r.status !== 'posted'} title={`${r.origin?.city} → ${r.destination?.city}`} onClick={() => navigate(`/rides/${r._id}`)}>{fmtTime(r.departureTime)}</button>)}
          </div>
        )}
      </div>
    </>
  )
}

export default function UserProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  useEffect(() => { api.get(`/users/${id}`).then(r => setData(r.data)).catch(() => navigate(-1)) }, [id])
  if (!data) return <Loader />
  const { user, reviews, upcoming = [], distanceShared = 0 } = data
  const drives = ['driver', 'both'].includes(user.role)

  return (
    <div className="violet">
      <ScreenHead title={drives ? 'Meet your driver' : 'Meet your co-rider'} right={<span />} />
      <main className="screen" style={{ padding: '6px 24px 32px' }}>
        <div className="text-center">
          <div className="meet-face"><Avatar user={user} size={104} /></div>
          <h2 style={{ fontSize: '1.6rem' }}>{user.name}</h2>
          <div className="row mt-8" style={{ justifyContent: 'center', gap: 6 }}><Stars value={user.rating} /><span className="small muted">· {user.ratingCount || 0} ratings</span></div>
        </div>

        <div className="stat-pair" style={{ margin: '22px 0' }}>
          <div><Icon name="car" /><span>{user.totalRides || 0}<small>Rides Shared</small></span></div>
          <div><Icon name="navigation" /><span>{distanceShared.toLocaleString('en-IN')} KM<small>Distance Shared</small></span></div>
        </div>

        {drives && <Availability rides={upcoming} />}

        {(user.bio || reviews.length > 0) && <div className="section-title mt-24">About &amp; reviews</div>}
        {user.bio && <p className="small muted">{user.bio}</p>}
        {reviews.map((r, i) => (
          <div key={i} className="row" style={{ alignItems: 'flex-start', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
            <Avatar user={r.from} size={34} />
            <div className="grow"><div className="between"><span className="bold small">{r.from?.name || 'SplitFare user'}</span><Stars value={r.score} size={12} /></div>{r.comment && <div className="small muted mt-8">{r.comment}</div>}</div>
          </div>
        ))}
      </main>
    </div>
  )
}
