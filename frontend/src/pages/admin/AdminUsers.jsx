import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import Icon from '../../components/Icon'
import { Avatar, Empty, Skeletons, Stars } from '../../components/ui'
import { fmtDate, errMsg, downloadCSV } from '../../utils/helpers'

export default function AdminUsers() {
  const [params] = useSearchParams()
  const [users, setUsers] = useState(null)
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState(params.get('status') || '')
  const [page, setPage] = useState(1)

  const load = () => api.get('/admin/users', { params: { search, role, verificationStatus: status, page, limit: 20 } })
    .then(r => { setUsers(r.data.users); setTotal(r.data.total); setPages(r.data.pages) }).catch(() => setUsers([]))
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t) }, [search, role, status, page])
  useEffect(() => { setPage(1) }, [search, role, status])

  const act = async (fn, msg) => { try { const r = await fn(); toast.success(r.data.message || msg); load() } catch (err) { toast.error(errMsg(err)) } }

  const exportCsv = () => downloadCSV('splitfare-users.csv', (users || []).map(u => ({
    Name: u.name, Email: u.email, Phone: u.phone, City: u.city, Role: u.role, Verification: u.verificationStatus, Rides: u.totalRides, Rating: u.rating, Active: u.isActive, Joined: fmtDate(u.createdAt),
  })))

  return (
    <div>
      <div className="page-head">
        <div><div className="eyebrow">Admin</div><h1>Users <span className="faint" style={{ fontSize: '1.1rem' }}>({total})</span></h1></div>
        <button className="btn btn-outline" onClick={exportCsv} disabled={!users?.length}><Icon name="download" size={16} />Export page</button>
      </div>
      <div className="row-wrap mb-16">
        <div className="input-icon grow" style={{ minWidth: 240 }}><Icon name="search" size={17} /><input className="input" placeholder="Search name, email, phone, city…" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <select className="input" style={{ width: 'auto' }} value={role} onChange={e => setRole(e.target.value)}>
          <option value="">All roles</option><option value="rider">Riders</option><option value="driver">Drivers</option><option value="both">Both</option>
        </select>
        <select className="input" style={{ width: 'auto' }} value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Any verification</option><option value="pending">Awaiting review</option><option value="approved">Verified</option><option value="rejected">Rejected</option>
        </select>
      </div>

      {users === null ? <Skeletons n={5} h={56} /> : users.length === 0 ? <div className="card"><Empty icon="users" title="No users match" /></div> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>User</th><th>Phone</th><th>Role</th><th>Verification</th><th>Trips</th><th>Joined</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u._id}>
                  <td><Link to={`/admin/users/${u._id}`} className="row" style={{ gap: 10 }}><Avatar user={u} size={34} /><div><div className="bold">{u.name}</div><div className="tiny faint">{u.email}</div></div></Link></td>
                  <td className="mono small">{u.phone}</td>
                  <td><span className="pill pill-neutral">{u.role}</span></td>
                  <td>{!u.govIdType && u.verificationStatus !== 'approved' ? <span className="pill pill-neutral">not submitted</span> : <span className={`pill pill-${u.verificationStatus === 'approved' ? 'success' : u.verificationStatus === 'rejected' ? 'danger' : 'warning'}`}>{u.verificationStatus}</span>}</td>
                  <td><div className="small">{u.totalRides}</div><Stars value={u.rating} size={11} /></td>
                  <td className="small muted">{fmtDate(u.createdAt)}</td>
                  <td><span className={`pill pill-dot pill-${u.isActive ? 'success' : 'danger'}`}>{u.isActive ? 'active' : 'disabled'}</span></td>
                  <td>
                    <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                      {u.verificationStatus !== 'approved' && u.govIdType && <button className="btn btn-success btn-sm" onClick={() => act(() => api.put(`/admin/users/${u._id}/verify`, { verificationStatus: 'approved' }), 'Approved')}>Approve</button>}
                      <button className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-soft'}`} onClick={() => confirm(`${u.isActive ? 'Disable' : 'Enable'} ${u.name}?`) && act(() => api.put(`/admin/users/${u._id}/toggle`))}>{u.isActive ? 'Disable' : 'Enable'}</button>
                      <Link to={`/admin/users/${u._id}`} className="btn btn-ghost btn-sm"><Icon name="chevronRight" size={16} /></Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="row mt-16" style={{ justifyContent: 'center' }}>
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><Icon name="chevronLeft" size={16} /></button>
          <span className="small muted">Page {page} of {pages}</span>
          <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}><Icon name="chevronRight" size={16} /></button>
        </div>
      )}
    </div>
  )
}
