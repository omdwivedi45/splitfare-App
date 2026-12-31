import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../utils/AuthContext'
import { Signature } from '../components/ui'
import { SplashArt, LeafArt, SocialArt, RideArt } from '../components/Art'
import Icon from '../components/Icon'

const SLIDES = [
  { Art: LeafArt, title: 'Sustainability', text: 'SplitFare lets everyone play their part against climate change. Fewer single-occupancy vehicles means a cleaner city.' },
  { Art: SocialArt, title: 'Social', text: 'Commuting doesn’t have to be boring. Connect with fellow carpoolers and enjoy the ride.' },
  { Art: RideArt, title: 'Split the fare', text: 'Share the route, pay your part directly by UPI, and board safely with a 4-digit OTP.' },
]

const ABOUT = [
  { icon: 'sparkles', title: 'Smart route matching', text: 'Rides are scored by pickup distance, drop distance, timing and trust.' },
  { icon: 'rupee', title: 'Direct UPI, zero commission', text: 'Pay your co-traveller straight from GPay or PhonePe.' },
  { icon: 'key', title: 'OTP-verified boarding', text: 'The driver checks your 4-digit code at pickup.' },
  { icon: 'navigation', title: 'Live tracking, chat and SOS', text: 'Follow the trip on the map and get help in one tap.' },
  { icon: 'shield', title: 'Verified community', text: 'Government ID checks, vehicle documents and two-way ratings.' },
]

const seen = () => { try { return !!localStorage.getItem('sf_onboarded') } catch { return true } }

function Onboarding({ onDone }) {
  const [i, setI] = useState(0)
  const { Art, title, text } = SLIDES[i]
  return (
    <div className="onboard">
      <button className="plain-btn small muted" style={{ alignSelf: 'flex-end' }} onClick={onDone}>Skip</button>
      <Art className="art" />
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="between" style={{ marginTop: 'auto', paddingTop: 20 }}>
        <div className="pager">{SLIDES.map((s, n) => <i key={s.title} className={n === i ? 'on' : ''} />)}</div>
        <button className="next-fab" onClick={() => i === SLIDES.length - 1 ? onDone() : setI(i + 1)} aria-label="Next"><Icon name="arrowRight" /></button>
      </div>
    </div>
  )
}

export default function Landing() {
  const { user } = useAuth()
  const [intro, setIntro] = useState(() => !seen())
  const done = () => { try { localStorage.setItem('sf_onboarded', '1') } catch { /* private mode */ } setIntro(false) }

  return (
    <div className="landing">
      {intro && !user && <Onboarding onDone={done} />}

      <section className="splash3">
        <SplashArt />
        <div style={{ flex: 1, display: 'grid', placeContent: 'center', textAlign: 'center' }}>
          <h1>SplitFare</h1>
          <p style={{ fontSize: '.8rem', opacity: .85 }}>Ride sharing &amp; Car pooling</p>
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

      <section className="about">
        <h2>Carpooling made simple</h2>
        {ABOUT.map(a => (
          <div key={a.title} className="about-item">
            <div className="list-icon tone-primary"><Icon name={a.icon} /></div>
            <div><h3 style={{ fontSize: '.95rem' }}>{a.title}</h3><p>{a.text}</p></div>
          </div>
        ))}
      </section>

      <section className="l-signature">
        <Signature />
      </section>
    </div>
  )
}
