import { Link } from 'react-router-dom'
import { useAuth } from '../utils/AuthContext'
import { SplashArt } from '../components/Art'

export default function Landing() {
  const { user } = useAuth()

  return (
    <div className="landing">
      <section className="splash3">
        <SplashArt />
        <div className="brand-mark">LaRa</div>
        <div style={{ flex: 1, display: 'grid', placeContent: 'center', textAlign: 'center' }}>
          <h1>SplitFare</h1>
          <p style={{ fontSize: '.85rem', opacity: .85, marginTop: 6 }}>Ride with convenience</p>
        </div>
        <div className="stack-sm">
          {user ? (
            <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} className="btn btn-white btn-lg btn-block">Open app</Link>
          ) : (
            <>
              <Link to="/register?role=rider" className="btn btn-white btn-lg btn-block">Ride with SplitFare</Link>
              <Link to="/register?role=driver" className="btn btn-glass3 btn-lg btn-block">Drive with SplitFare</Link>
              <p className="text-center small mt-8">Already have an account? <Link to="/login" className="bold">Log in</Link></p>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
