import { createContext, useContext, useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../utils/AuthContext'
import { useSocket } from '../utils/SocketContext'
import { useTheme } from '../utils/ThemeContext'
import { Avatar } from './ui'
import Icon from './Icon'

const USER_NAV = [
  { to: '/dashboard', label: 'Find a ride', icon: 'home' },
  { to: '/find', label: 'Available rides', icon: 'search' },
  { to: '/post', label: 'Offer / request a ride', icon: 'plus' },
  { to: '/rides', label: 'My trips', icon: 'route' },
  { to: '/commute', label: 'Commute schedule', icon: 'calendar' },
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
  { to: '/profile', label: 'My profile', icon: 'user' },
]

const MenuContext = createContext(() => {})
export const useMenu = () => useContext(MenuContext)

function Drawer({ onClose }) {
  const { user, logout } = useAuth()
  const { unread, connected } = useSocket()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  const nav = user.role === 'admin' ? ADMIN_NAV : USER_NAV
  return (
    <div className="drawer-bg" onClick={e => e.target === e.currentTarget && onClose()}>
      <aside className="drawer">
        <div className="row mb-8" style={{ gap: 8 }}>
          <button type="button" className="icon-btn" style={{ width: 34, height: 34 }} onClick={onClose} aria-label="Back"><Icon name="arrowLeft" size={18} /></button>
          <Avatar user={user} size={34} />
          <div className="grow">
            <div className="bold truncate">{user.name}</div>
            <div className="tiny faint" style={{ textTransform: 'capitalize' }}>{user.role} · ⭐ {(user.rating || 5).toFixed(1)}</div>
          </div>
          <span className="live-dot" style={{ background: connected ? undefined : 'var(--text-3)' }} title={connected ? 'Live updates on' : 'Reconnecting…'} />
        </div>
        <nav className="col" style={{ gap: 2 }}>
          {nav.map(l => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
              <Icon name={l.icon} size={19} />{l.label}
              {l.badge && unread > 0 && <span className="count">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="drawer-foot">
          <button className="side-link plain-btn" onClick={toggle}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={19} />{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
          <button className="side-link plain-btn" style={{ color: 'var(--danger)' }} onClick={() => { logout(); navigate('/') }}><Icon name="logout" size={19} />Log out</button>
        </div>
      </aside>
    </div>
  )
}

export function MenuProvider({ children }) {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { setOpen(false) }, [pathname])
  return (
    <MenuContext.Provider value={() => setOpen(true)}>
      {children}
      {open && <Drawer onClose={() => setOpen(false)} />}
    </MenuContext.Provider>
  )
}

export function BackButton({ to }) {
  const navigate = useNavigate()
  const fallback = () => (to ? navigate(to) : window.history.state?.idx > 0 ? navigate(-1) : navigate('/dashboard'))
  return <button type="button" className="icon-btn" onClick={fallback} aria-label="Back"><Icon name="arrowLeft" /></button>
}

export function ScreenHead({ title, back = true, right }) {
  const openMenu = useMenu()
  return (
    <header className="screen-head">
      {back ? <BackButton /> : <span />}
      <h1 className="truncate">{title}</h1>
      {right ?? <button type="button" className="icon-btn" onClick={openMenu} aria-label="Menu"><Icon name="menu" /></button>}
    </header>
  )
}
