import { useEffect, useRef, useState } from 'react'
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../utils/AuthContext'
import { useSocket } from '../utils/SocketContext'
import { useTheme } from '../utils/ThemeContext'
import { Avatar } from './ui'
import NotificationBell from './NotificationBell'
import Icon from './Icon'

const USER_NAV = [
  { to: '/dashboard', label: 'Home', icon: 'home' },
  { to: '/find', label: 'Find a ride', short: 'Find', icon: 'search' },
  { to: '/rides', label: 'My trips', short: 'Trips', icon: 'route' },
  { to: '/payments', label: 'Payments', icon: 'wallet' },
  { to: '/vehicles', label: 'Vehicles', icon: 'car' },
  { to: '/notifications', label: 'Notifications', icon: 'bell', badge: true },
  { to: '/profile', label: 'Profile', icon: 'user' },
]
const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: 'chart', end: true },
  { to: '/admin/users', label: 'Users', icon: 'users' },
  { to: '/admin/vehicles', label: 'Vehicles', icon: 'car' },
  { to: '/admin/rides', label: 'Rides', icon: 'route' },
  { to: '/admin/payments', label: 'Payments', icon: 'wallet' },
  { to: '/admin/broadcast', label: 'Broadcast', icon: 'megaphone' },
]
const TITLES = {
  '/dashboard': 'Home', '/find': 'Find a ride', '/post': 'Offer or request a ride', '/rides': 'My trips', '/payments': 'Payments',
  '/vehicles': 'Vehicles', '/notifications': 'Notifications', '/profile': 'Profile', '/admin': 'Admin overview',
}

function ThemeButton() {
  const { theme, toggle } = useTheme()
  return (
    <button className="icon-btn bordered" onClick={toggle} aria-label="Toggle theme" title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  const go = (to) => { setOpen(false); navigate(to) }
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', padding: 2, borderRadius: '50%' }} aria-label="Account menu">
        <Avatar user={user} size={38} />
      </button>
      {open && (
        <div className="dropdown">
          <div className="row" style={{ padding: '10px 12px 12px' }}>
            <Avatar user={user} size={40} />
            <div className="grow"><div className="bold truncate">{user.name}</div><div className="tiny faint" style={{ textTransform: 'capitalize' }}>{user.role} · ⭐ {user.rating?.toFixed(1)}</div></div>
          </div>
          <div className="divider" style={{ margin: '0 0 6px' }} />
          <button className="dd-item" onClick={() => go('/profile')}><Icon name="user" size={17} />Profile & settings</button>
          {user.role !== 'admin' && <button className="dd-item" onClick={() => go('/payments')}><Icon name="wallet" size={17} />Payments</button>}
          {user.role !== 'admin' && <button className="dd-item" onClick={() => go('/vehicles')}><Icon name="car" size={17} />Vehicles</button>}
          {user.role === 'admin' && <button className="dd-item" onClick={() => go('/admin')}><Icon name="chart" size={17} />Admin panel</button>}
          <div className="divider" style={{ margin: '6px 0' }} />
          <button className="dd-item danger" onClick={() => { logout(); navigate('/') }}><Icon name="logout" size={17} />Log out</button>
        </div>
      )}
    </div>
  )
}

export default function AppShell() {
  const { user, logout } = useAuth()
  const { connected, unread } = useSocket()
  const location = useLocation()
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const isAdmin = user?.role === 'admin'
  const nav = isAdmin ? ADMIN_NAV : USER_NAV

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [location.pathname])

  const title = TITLES[location.pathname] || (location.pathname.startsWith('/rides/') ? 'Ride details' : location.pathname.startsWith('/admin') ? 'Admin' : '')
  const bottom = isAdmin
    ? ADMIN_NAV.slice(0, 5)
    : [USER_NAV[0], USER_NAV[1], { fab: true }, USER_NAV[2], { to: '/profile', label: 'Account', icon: 'user' }]

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link to={isAdmin ? '/admin' : '/dashboard'} className="brand">
          <span className="brand-mark"><Icon name="route" size={19} stroke={2.4} /></span>
          <span>SplitFare<small>{isAdmin ? 'Admin console' : 'Ride together'}</small></span>
        </Link>
        {!isAdmin && (
          <Link to="/post" className="btn btn-grad btn-block side-cta"><Icon name="plus" size={18} />Offer / Request ride</Link>
        )}
        <div className="side-section">{isAdmin ? 'Manage' : 'Menu'}</div>
        <nav className="col" style={{ gap: 2 }}>
          {nav.map(l => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
              <Icon name={l.icon} size={19} />{l.label}
              {l.badge && unread > 0 && <span className="count">{unread}</span>}
            </NavLink>
          ))}
          {isAdmin && <NavLink to="/profile" className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}><Icon name="user" size={19} />My profile</NavLink>}
        </nav>
        <div className="side-foot">
          <div className="side-user">
            <Avatar user={user} size={36} />
            <div className="meta"><div className="name">{user.name}</div><div className="sub">{user.role}{user.verificationStatus === 'approved' ? ' · verified' : ''}</div></div>
            <button className="icon-btn" onClick={() => { logout(); navigate('/') }} title="Log out"><Icon name="logout" size={18} /></button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
          <Link to={isAdmin ? '/admin' : '/dashboard'} className="brand">
            <span className="brand-mark"><Icon name="route" size={17} stroke={2.4} /></span>SplitFare
          </Link>
          <div className="topbar-title">{title}</div>
          <div className="topbar-actions">
            <span className={`conn ${connected ? 'on' : ''}`} title={connected ? 'Live updates on' : 'Reconnecting…'} />
            <ThemeButton />
            <NotificationBell />
            <UserMenu />
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>

        <footer className="app-footer">
          <div className="tiny">© {new Date().getFullYear()} SplitFare · Share the ride, split the cost</div>
        </footer>
      </div>

      <nav className="bottom-nav">
        {bottom.map((l, i) => l.fab
          ? <Link key="fab" to="/post" className="bn-fab" aria-label="Offer or request a ride"><Icon name="plus" size={24} stroke={2.6} /></Link>
          : (
            <NavLink key={l.to} to={l.to} end={l.end || l.to === '/admin'} className={({ isActive }) => `bn-item ${isActive ? 'active' : ''}`}>
              <Icon name={l.icon} size={22} />
              {l.short || l.label}
              {l.to === '/profile' && unread > 0 && <span className="dot" />}
            </NavLink>
          ))}
      </nav>
    </div>
  )
}

export function PublicNav() {
  const { user } = useAuth()
  return (
    <header className="pub-nav">
      <div className="pub-nav-inner">
        <Link to="/" className="brand"><span className="brand-mark"><Icon name="route" size={19} stroke={2.4} /></span>SplitFare</Link>
        <div style={{ marginLeft: 'auto' }} className="row">
          <ThemeButton />
          {user
            ? <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} className="btn btn-primary">Open app <Icon name="arrowRight" size={16} /></Link>
            : <>
                <Link to="/login" className="btn btn-ghost hide-mobile">Log in</Link>
                <Link to="/register" className="btn btn-primary">Get started</Link>
              </>}
        </div>
      </div>
    </header>
  )
}
