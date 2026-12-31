import { NavLink } from 'react-router-dom'
import Icon from './Icon'

const TABS = [
  { to: '/dashboard', label: 'Home', icon: 'home' },
  { to: '/find', label: 'Find', icon: 'search' },
  { to: '/post', label: 'Post', icon: 'plus', fab: true },
  { to: '/rides', label: 'Rides', icon: 'route' },
  { to: '/profile', label: 'Profile', icon: 'user' },
]

export default function BottomNav() {
  return (
    <nav className="bottom-nav">
      {TABS.map(t => (
        <NavLink key={t.to} to={t.to} className={({ isActive }) => t.fab ? 'bn-fab' : `bn-item ${isActive ? 'on' : ''}`}>
          <span className="bn-ic"><Icon name={t.icon} size={t.fab ? 22 : 20} /></span>
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}
