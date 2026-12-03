import { Link } from 'react-router-dom'
import { PublicNav } from '../components/AppShell'
import { Avatar, RouteLine, Signature } from '../components/ui'
import Icon from '../components/Icon'

const FEATURES = [
  { icon: 'sparkles', tone: 'primary', title: 'Smart route matching', text: 'We score every ride by pickup distance, drop distance, timing and trust — best matches first.' },
  { icon: 'rupee', tone: 'success', title: 'Direct UPI, zero commission', text: 'Pay your co-traveller straight from GPay / PhonePe. No wallet top-ups, no platform cut.' },
  { icon: 'key', tone: 'accent', title: 'OTP-verified boarding', text: 'Every rider gets a 4-digit code. The driver verifies it at pickup — no wrong-car mix-ups.' },
  { icon: 'message', tone: 'info', title: 'In-ride chat', text: 'Coordinate pickup with one-tap quick replies. Your phone number stays private until you match.' },
  { icon: 'navigation', tone: 'primary', title: 'Live trip tracking', text: 'Follow the driver on the map in real time once the ride starts. Share the trip with family.' },
  { icon: 'alert', tone: 'danger', title: 'One-tap SOS', text: 'Alerts the safety team and your co-travellers with your live location, and calls your emergency contact.' },
  { icon: 'shield', tone: 'success', title: 'Verified community', text: 'Government-ID verification, vehicle document checks and two-way ratings after every trip.' },
  { icon: 'leaf', tone: 'success', title: 'Track your impact', text: 'See money saved and CO₂ avoided every month on your personal dashboard.' },
]

const STEPS = [
  { title: 'Post or search', text: 'Offer empty seats in your car, or tell us where you need to go.' },
  { title: 'Match & chat', text: 'Request a seat, get accepted, and plan pickup in the ride chat.' },
  { title: 'Board with OTP', text: 'Share your 4-digit code with the driver and you are on your way.' },
  { title: 'Split & rate', text: 'Pay your share by UPI in one tap, then rate each other.' },
]

export default function Landing() {
  return (
    <div className="landing">
      <PublicNav />

      <section className="l-hero">
        <div className="l-blob" style={{ width: 420, height: 420, background: '#8b5cf6', top: -120, left: -120 }} />
        <div className="l-blob" style={{ width: 380, height: 380, background: '#ff8a3d', bottom: -160, right: -80, opacity: 0.3 }} />
        <div className="wrap l-hero-grid">
          <div className="rise">
            <div className="l-badge"><b>NEW</b> Live tracking, chat & OTP boarding</div>
            <h1>Going the same way?<br /><span className="grad-text">Split the fare.</span></h1>
            <p>SplitFare matches drivers with empty seats to riders on the same route. Travel together, pay your share directly by UPI, and cut your commute cost by up to 75%.</p>
            <div className="row-wrap">
              <Link to="/register" className="btn btn-grad btn-lg">Start riding free <Icon name="arrowRight" size={18} /></Link>
              <Link to="/login" className="btn btn-outline btn-lg">I have an account</Link>
            </div>
            <div className="row mt-24 small muted" style={{ gap: 18, flexWrap: 'wrap' }}>
              <span className="row" style={{ gap: 6 }}><Icon name="check" size={16} style={{ color: 'var(--success)' }} />No commission</span>
              <span className="row" style={{ gap: 6 }}><Icon name="check" size={16} style={{ color: 'var(--success)' }} />Verified users</span>
              <span className="row" style={{ gap: 6 }}><Icon name="check" size={16} style={{ color: 'var(--success)' }} />Works on any phone</span>
            </div>
          </div>

          <div className="rise rise-2" style={{ position: 'relative' }}>
            <div className="l-phone">
              <div className="between mb-16">
                <div className="row"><Avatar name="Rahul Verma" size={40} /><div><div className="bold small">Rahul Verma</div><div className="tiny faint">⭐ 4.9 · Honda City · 3 seats</div></div></div>
                <div className="match-ring" style={{ '--p': 94 }}><span>94%</span></div>
              </div>
              <RouteLine origin={{ address: 'MP Nagar Zone 2, Bhopal' }} destination={{ address: 'Raja Bhoj Airport, Bhopal' }} />
              <div className="soft-card card-pad-sm mt-16 between">
                <div><div className="tiny faint bold">YOUR SHARE</div><div style={{ fontSize: '1.6rem', fontWeight: 800 }}>₹96</div></div>
                <div style={{ textAlign: 'right' }}><div className="tiny faint bold">SOLO CAB</div><div className="muted" style={{ textDecoration: 'line-through', fontWeight: 700 }}>₹384</div></div>
              </div>
              <button className="btn btn-primary btn-block mt-16" tabIndex={-1}>Request seat</button>
            </div>
            <div className="l-float hide-mobile" style={{ left: -10, top: 40 }}><span className="live-dot" />Driver 2 min away</div>
            <div className="l-float hide-mobile" style={{ right: 24, bottom: -22, animationDelay: '1.5s' }}><Icon name="key" size={16} style={{ color: 'var(--accent)' }} />OTP 4821 verified</div>
          </div>
        </div>
      </section>

      <section style={{ paddingTop: 20 }}>
        <div className="wrap card card-pad l-stats">
          {[['Up to 75%', 'cheaper than a solo cab'], ['0%', 'platform commission'], ['4-digit', 'OTP at every pickup'], ['Real-time', 'tracking & chat']].map(([v, l]) => (
            <div key={l} className="l-stat"><b className="grad-text">{v}</b><span>{l}</span></div>
          ))}
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="l-center"><div className="eyebrow">How it works</div><h2>From search to drop-off in four steps</h2></div>
          <div className="grid g-4">
            {STEPS.map((s, i) => (
              <div key={s.title} className="card card-pad">
                <div className="l-step-n">0{i + 1}</div>
                <h3 style={{ fontSize: '1.05rem', marginBottom: 6 }}>{s.title}</h3>
                <p className="muted small">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ background: 'var(--surface)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div className="wrap">
          <div className="l-center"><div className="eyebrow">Features</div><h2>Everything a shared ride needs</h2><p>Built for daily office commutes, college runs and intercity trips.</p></div>
          <div className="grid g-4">
            {FEATURES.map(f => (
              <div key={f.title} className="l-feature">
                <div className={`ic tone-${f.tone}`}><Icon name={f.icon} size={22} /></div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ paddingTop: 0 }}>
        <div className="wrap hero-card card-pad" style={{ padding: 'clamp(28px, 5vw, 56px)', textAlign: 'center' }}>
          <h2 style={{ fontSize: 'clamp(1.6rem, 4vw, 2.4rem)', color: '#fff' }}>Your next ride is already going your way.</h2>
          <p style={{ opacity: 0.9, margin: '12px auto 24px', maxWidth: 520 }}>Join free in under a minute. Offer a seat or find one today.</p>
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            <Link to="/register" className="btn btn-white btn-lg">Create free account</Link>
            <Link to="/login" className="btn btn-glass btn-lg">Log in</Link>
          </div>
        </div>
      </section>

      <section className="l-signature">
        <Signature />
      </section>

      <footer className="l-footer">
        <div className="wrap between" style={{ flexWrap: 'wrap' }}>
          <div className="row"><span className="brand-mark" style={{ width: 30, height: 30 }}><Icon name="route" size={16} /></span><b>SplitFare</b><span className="faint small">© {new Date().getFullYear()}</span></div>
          <span className="faint small">Share the ride, split the cost</span>
        </div>
      </footer>
    </div>
  )
}
