import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../utils/api'
import Icon from '../components/Icon'
import { Avatar, Loader, Stars, Empty } from '../components/ui'
import { fmtDate, timeAgo } from '../utils/helpers'

export default function UserProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  useEffect(() => { api.get(`/users/${id}`).then(r => setData(r.data)).catch(() => navigate(-1)) }, [id])
  if (!data) return <Loader />
  const { user, reviews } = data
  return (
    <div className="content narrow" style={{ padding: 0 }}>
      <button className="btn btn-ghost btn-sm mb-16" onClick={() => navigate(-1)}><Icon name="arrowLeft" size={16} />Back</button>
      <div className="card card-pad mb-24" style={{ textAlign: 'center', background: 'var(--grad-soft)' }}>
        <div className="center mb-16"><Avatar user={user} size={96} ring /></div>
        <div className="row" style={{ justifyContent: 'center', gap: 8 }}><h1 style={{ fontSize: '1.5rem' }}>{user.name}</h1>{user.verificationStatus === 'approved' && <span className="pill pill-info"><Icon name="shield" size={12} />Verified</span>}</div>
        <div className="muted small mt-8">{user.city || 'India'} · {user.role === 'both' ? 'Driver & rider' : user.role} · Joined {fmtDate(user.createdAt)}</div>
        {user.bio && <p className="mt-16" style={{ maxWidth: 480, margin: '16px auto 0' }}>{user.bio}</p>}
        <div className="grid g-3 mt-24" style={{ maxWidth: 480, margin: '24px auto 0', gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div><div className="bold" style={{ fontSize: '1.4rem' }}>{(user.rating || 5).toFixed(1)}</div><div className="tiny faint">Rating</div></div>
          <div><div className="bold" style={{ fontSize: '1.4rem' }}>{user.totalRides || 0}</div><div className="tiny faint">Trips</div></div>
          <div><div className="bold" style={{ fontSize: '1.4rem' }}>{(user.co2Saved || 0).toFixed(0)}kg</div><div className="tiny faint">CO₂ saved</div></div>
        </div>
      </div>
      <div className="section-title">Reviews <span className="faint small">{user.ratingCount || 0} total</span></div>
      <div className="card">
        {reviews.length === 0 ? <Empty icon="star" title="No reviews yet" text="Reviews appear after completed trips." />
          : reviews.map((r, i) => (
            <div key={i} className="list-row" style={{ alignItems: 'flex-start' }}>
              <Avatar user={r.from} size={36} />
              <div className="grow"><div className="between"><span className="bold small">{r.from?.name || 'SplitFare user'}</span><Stars value={r.score} size={12} /></div>{r.comment && <div className="small muted mt-8">{r.comment}</div>}</div>
            </div>
          ))}
      </div>
    </div>
  )
}
