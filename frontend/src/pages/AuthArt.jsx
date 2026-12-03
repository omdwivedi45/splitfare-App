import { Link } from 'react-router-dom'
import Icon from '../components/Icon'

export default function AuthArt({ title, points }) {
  return (
    <div className="auth-art">
      <Link to="/" className="brand" style={{ padding: 0, color: '#fff' }}>
        <span className="brand-mark" style={{ background: 'rgba(255,255,255,0.2)', boxShadow: 'none' }}><Icon name="route" size={19} stroke={2.4} /></span>SplitFare
      </Link>
      <div style={{ position: 'relative', zIndex: 1 }}>
        <h2>{title}</h2>
        <div className="stack-sm mt-24">
          {points.map(p => (
            <div key={p} className="row" style={{ gap: 10, fontWeight: 600 }}>
              <span style={{ width: 26, height: 26, borderRadius: 8, background: 'rgba(255,255,255,0.2)', display: 'grid', placeItems: 'center' }}><Icon name="check" size={15} stroke={3} /></span>{p}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
