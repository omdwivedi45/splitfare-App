import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Line, Doughnut, Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler } from 'chart.js'
import api from '../../utils/api'
import { useTheme } from '../../utils/ThemeContext'
import { useSocketEvent } from '../../utils/SocketContext'
import Icon from '../../components/Icon'
import { Avatar, Loader, StatTile, StatusPill } from '../../components/ui'
import { inr, timeAgo, fmtDay, fmtTime, routeTitle } from '../../utils/helpers'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler)

const MONTH = (m) => new Date(2000, m - 1).toLocaleString('en-IN', { month: 'short' })

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const { theme } = useTheme()
  const load = () => api.get('/admin/dashboard').then(r => setData(r.data)).catch(() => {})
  useEffect(() => { load() }, [])
  useSocketEvent('notification', load)

  if (!data) return <Loader />
  const { stats, recentUsers, recentRides, monthlyTrend, revenueTrend = [], roleSplit = [] } = data

  const css = getComputedStyle(document.documentElement)
  const c = (v) => css.getPropertyValue(v).trim()
  const grid = theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(18,22,40,0.06)'
  const tick = c('--text-3')
  const opts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { backgroundColor: c('--surface'), titleColor: c('--text'), bodyColor: c('--text-2'), borderColor: c('--border'), borderWidth: 1, padding: 10 } },
    scales: { x: { grid: { display: false }, ticks: { color: tick } }, y: { grid: { color: grid }, ticks: { color: tick, precision: 0 }, beginAtZero: true } },
  }

  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div><div className="eyebrow">Admin console</div><h1>Platform overview</h1><p>Live health of SplitFare at a glance.</p></div>
        <Link to="/admin/broadcast" className="btn btn-primary"><Icon name="megaphone" size={17} />Broadcast</Link>
      </div>

      {(stats.pendingVerifications > 0 || stats.pendingVehicles > 0) && (
        <div className="banner warning">
          <Icon name="alert" />
          <span>{[stats.pendingVerifications && `${stats.pendingVerifications} user ID${stats.pendingVerifications === 1 ? '' : 's'}`, stats.pendingVehicles && `${stats.pendingVehicles} vehicle${stats.pendingVehicles === 1 ? '' : 's'}`].filter(Boolean).join(' and ')} waiting for review.</span>
          <Link to={stats.pendingVerifications ? '/admin/users?status=pending' : '/admin/vehicles'}>Review now</Link>
        </div>
      )}

      <div className="grid g-4">
        <StatTile icon="users" label="Users" value={stats.totalUsers} tone="primary" />
        <StatTile icon="route" label="Total rides" value={stats.totalRides} tone="accent" />
        <StatTile icon="rupee" label="Settled volume" value={inr(stats.totalRevenue)} tone="success" />
        <StatTile icon="car" label="Vehicles" value={stats.totalVehicles} tone="info" />
        <StatTile icon="navigation" label="On trip now" value={stats.activeRides} tone="success" />
        <StatTile icon="calendar" label="Open / upcoming" value={stats.postedRides ?? '—'} tone="primary" />
        <StatTile icon="flag" label={`Completed · ${stats.matchRate}%`} value={stats.completedRides} tone="accent" />
        <StatTile icon="x" label="Cancelled" value={stats.cancelledRides} tone="danger" />
      </div>

      <div className="split-r">
        <div className="card card-pad">
          <div className="section-title">Rides per month</div>
          <div style={{ height: 240 }}>
            <Line options={opts} data={{
              labels: monthlyTrend.map(m => MONTH(m._id.month)),
              datasets: [{ data: monthlyTrend.map(m => m.count), borderColor: c('--primary'), backgroundColor: c('--primary-soft'), fill: true, tension: 0.4, pointRadius: 4, pointBackgroundColor: c('--primary') }],
            }} />
          </div>
        </div>
        <div className="card card-pad">
          <div className="section-title">User roles</div>
          <div style={{ height: 240 }}>
            <Doughnut options={{ responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { position: 'bottom', labels: { color: tick, usePointStyle: true, padding: 16 } } } }} data={{
              labels: roleSplit.map(r => r._id),
              datasets: [{ data: roleSplit.map(r => r.count), backgroundColor: [c('--primary'), c('--accent'), '#8b5cf6', c('--success')], borderWidth: 0 }],
            }} />
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <div className="section-title">Settled payments per month</div>
        <div style={{ height: 200 }}>
          <Bar options={opts} data={{
            labels: revenueTrend.map(m => MONTH(m._id.month)),
            datasets: [{ data: revenueTrend.map(m => m.total), backgroundColor: c('--accent'), borderRadius: 8, maxBarThickness: 36 }],
          }} />
        </div>
      </div>

      <div className="grid g-2">
        <div className="card">
          <div className="card-head">Newest users <Link to="/admin/users" className="btn btn-ghost btn-sm">All <Icon name="chevronRight" size={15} /></Link></div>
          {recentUsers.map(u => (
            <Link key={u._id} to={`/admin/users/${u._id}`} className="list-row">
              <Avatar user={u} size={38} />
              <div className="grow"><div className="bold small">{u.name}</div><div className="tiny faint">{u.email} · {timeAgo(u.createdAt)}</div></div>
              <span className={`pill pill-${u.verificationStatus === 'approved' ? 'success' : u.govIdType ? 'warning' : 'neutral'}`}>{u.verificationStatus === 'approved' ? 'verified' : u.govIdType ? 'review' : 'new'}</span>
            </Link>
          ))}
        </div>
        <div className="card">
          <div className="card-head">Latest rides <Link to="/admin/rides" className="btn btn-ghost btn-sm">All <Icon name="chevronRight" size={15} /></Link></div>
          {recentRides.map(r => (
            <Link key={r._id} to={`/rides/${r._id}`} className="list-row">
              <div className="list-icon tone-primary"><Icon name={r.role === 'driver' ? 'car' : 'user'} /></div>
              <div className="grow"><div className="bold small truncate">{routeTitle(r)}</div><div className="tiny faint">{r.postedBy?.name} · {fmtDay(r.departureTime)} {fmtTime(r.departureTime)}</div></div>
              <StatusPill status={r.status} />
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
