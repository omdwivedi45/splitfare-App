import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSocket } from '../utils/SocketContext'
import { timeAgo } from '../utils/helpers'
import Icon from './Icon'

export const NOTIF_META = {
  ride_request: { icon: 'users', tone: 'primary' },
  match_accepted: { icon: 'check', tone: 'success' },
  match_rejected: { icon: 'x', tone: 'danger' },
  ride_started: { icon: 'navigation', tone: 'success' },
  ride_completed: { icon: 'flag', tone: 'success' },
  ride_cancelled: { icon: 'x', tone: 'danger' },
  rider_left: { icon: 'logout', tone: 'warning' },
  payment_due: { icon: 'rupee', tone: 'warning' },
  payment_submitted: { icon: 'wallet', tone: 'info' },
  payment_confirmed: { icon: 'check', tone: 'success' },
  chat: { icon: 'message', tone: 'primary' },
  sos: { icon: 'alert', tone: 'danger' },
  rating: { icon: 'star', tone: 'accent' },
  verification: { icon: 'shield', tone: 'info' },
  system: { icon: 'megaphone', tone: 'accent' },
}

export function NotificationItem({ n, onOpen }) {
  const meta = NOTIF_META[n.type] || NOTIF_META.system
  return (
    <button className={`notif ${n.read ? '' : 'unread'}`} onClick={() => onOpen(n)}>
      <div className={`ic tone-${meta.tone}`}><Icon name={meta.icon} size={17} /></div>
      <div className="grow">
        <div className="t">{n.title}</div>
        {n.body && <div className="b">{n.body}</div>}
        <div className="time">{timeAgo(n.createdAt)}</div>
      </div>
    </button>
  )
}

export default function NotificationBell() {
  const { notifications, unread, markRead, markAllRead } = useSocket()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const openItem = (n) => {
    if (!n.read) markRead(n._id)
    setOpen(false)
    if (n.link) navigate(n.link)
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="icon-btn bordered" onClick={() => setOpen(o => !o)} aria-label="Notifications">
        <Icon name="bell" />
        {unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="dropdown notif-panel">
          <div className="between" style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
            <b>Notifications</b>
            {unread > 0 && <button className="btn btn-ghost btn-sm" onClick={markAllRead}>Mark all read</button>}
          </div>
          <div className="notif-list">
            {notifications.length === 0
              ? <div className="empty" style={{ padding: 32 }}><Icon name="bell" size={26} /><p>You're all caught up</p></div>
              : notifications.slice(0, 12).map(n => <NotificationItem key={n._id} n={n} onOpen={openItem} />)}
          </div>
          <button className="dd-item" style={{ justifyContent: 'center', borderTop: '1px solid var(--border)', borderRadius: 0 }} onClick={() => { setOpen(false); navigate('/notifications') }}>
            View all
          </button>
        </div>
      )}
    </div>
  )
}
