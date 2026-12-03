import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSocket } from '../utils/SocketContext'
import { NotificationItem } from '../components/NotificationBell'
import { Empty } from '../components/ui'
import Icon from '../components/Icon'

const GROUPS = [['all', 'All'], ['unread', 'Unread'], ['ride', 'Rides'], ['payment', 'Payments'], ['system', 'Updates']]

export default function NotificationsPage() {
  const { notifications, unread, markRead, markAllRead, clearAll, reload } = useSocket()
  const [filter, setFilter] = useState('all')
  const navigate = useNavigate()
  useEffect(() => { reload() }, [])

  const list = notifications.filter(n => {
    if (filter === 'unread') return !n.read
    if (filter === 'ride') return n.type.startsWith('ride') || n.type.startsWith('match') || n.type === 'rider_left' || n.type === 'sos'
    if (filter === 'payment') return n.type.startsWith('payment')
    if (filter === 'system') return ['system', 'verification', 'rating'].includes(n.type)
    return true
  })

  const open = (n) => { if (!n.read) markRead(n._id); if (n.link) navigate(n.link) }

  return (
    <div className="content narrow" style={{ padding: 0 }}>
      <div className="page-head">
        <div><div className="eyebrow">Inbox</div><h1>Notifications</h1><p>{unread ? `${unread} unread` : 'You\'re all caught up.'}</p></div>
        <div className="row" style={{ gap: 8 }}>
          {unread > 0 && <button className="btn btn-outline btn-sm" onClick={markAllRead}><Icon name="check" size={15} />Mark all read</button>}
          {notifications.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => confirm('Clear all notifications?') && clearAll()}><Icon name="trash" size={15} />Clear</button>}
        </div>
      </div>
      <div className="chip-scroll mb-16">{GROUPS.map(([k, l]) => <span key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l}</span>)}</div>
      <div className="card" style={{ overflow: 'hidden' }}>
        {list.length === 0 ? <Empty icon="bell" title="No notifications" text="Ride requests, payment updates and messages from SplitFare will appear here." />
          : list.map(n => <NotificationItem key={n._id} n={n} onOpen={open} />)}
      </div>
    </div>
  )
}
