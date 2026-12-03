import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../utils/api'
import Icon from '../components/Icon'
import { Empty, ImageUpload, Modal, Skeletons, Switch } from '../components/ui'
import { errMsg, VEHICLE_ICON, inr } from '../utils/helpers'

const BLANK = { type: 'car', brand: '', model: '', year: new Date().getFullYear(), color: '', plateNumber: '', capacity: 5, fuelType: 'petrol', acAvailable: false, rcImage: '', insuranceImage: '', pollutionImage: '' }
const STATUS = { pending: ['warning', 'Under review'], approved: ['success', 'Verified'], rejected: ['danger', 'Rejected'] }

export default function Vehicles() {
  const [params] = useSearchParams()
  const [vehicles, setVehicles] = useState(null)
  const [open, setOpen] = useState(false)
  const [docsFor, setDocsFor] = useState(null)
  const [form, setForm] = useState(BLANK)
  const [saving, setSaving] = useState(false)
  const set = k => e => setForm({ ...form, [k]: e.target.value })

  const load = () => api.get('/vehicles/my').then(r => setVehicles(r.data.vehicles)).catch(() => setVehicles([]))
  useEffect(() => { load() }, [])

  const add = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post('/vehicles', { ...form, year: +form.year, capacity: +form.capacity })
      toast.success('Vehicle added! It will be reviewed within 24 hours.')
      setOpen(false); setForm(BLANK); load()
    } catch (err) { toast.error(errMsg(err, 'Could not add vehicle')) } finally { setSaving(false) }
  }

  const saveDocs = async () => {
    setSaving(true)
    try {
      const { rcImage, insuranceImage, pollutionImage, acAvailable, color } = docsFor
      await api.put(`/vehicles/${docsFor._id}`, { rcImage, insuranceImage, pollutionImage, acAvailable, color })
      toast.success('Vehicle updated')
      setDocsFor(null); load()
    } catch (err) { toast.error(errMsg(err)) } finally { setSaving(false) }
  }

  const remove = async (v) => {
    if (!confirm(`Remove ${v.brand} ${v.model} (${v.plateNumber})?`)) return
    try { await api.delete(`/vehicles/${v._id}`); toast.success('Vehicle removed'); load() } catch (err) { toast.error(errMsg(err)) }
  }

  const seatsFor = (t, cap) => t === 'bike' ? 1 : t === 'auto' ? 2 : Math.max(1, cap - 1)

  return (
    <div>
      <div className="page-head">
        <div><div className="eyebrow">Garage</div><h1>Your vehicles</h1><p>Add a car, bike or auto to start offering seats.</p></div>
        <button className="btn btn-primary" onClick={() => setOpen(true)}><Icon name="plus" size={17} />Add vehicle</button>
      </div>

      {params.get('welcome') && vehicles?.length === 0 && (
        <div className="banner info mb-24"><Icon name="sparkles" />Welcome aboard! Add your vehicle to publish your first ride.</div>
      )}

      {vehicles === null ? <Skeletons n={2} h={180} />
        : vehicles.length === 0 ? (
          <div className="card"><Empty icon="car" title="No vehicles yet" text="Register a vehicle once and reuse it for every ride you offer." action={<button className="btn btn-primary" onClick={() => setOpen(true)}><Icon name="plus" size={17} />Add your first vehicle</button>} /></div>
        ) : (
          <div className="grid g-auto">
            {vehicles.map(v => {
              const [tone, label] = STATUS[v.verificationStatus] || STATUS.pending
              const docs = [v.rcImage, v.insuranceImage, v.pollutionImage].filter(Boolean).length
              return (
                <div key={v._id} className="card card-pad stack-sm">
                  <div className="row">
                    <div className="list-icon tone-primary" style={{ fontSize: '1.7rem', width: 54, height: 54 }}>{VEHICLE_ICON[v.type]}</div>
                    <div className="grow"><div className="bold">{v.brand} {v.model}</div><div className="small muted">{v.year} · {v.color}</div></div>
                    <span className={`pill pill-dot pill-${tone}`}>{label}</span>
                  </div>
                  <div className="mono bold center" style={{ background: 'var(--surface-2)', border: '1.5px solid var(--border-strong)', borderRadius: 8, padding: '6px', letterSpacing: '0.12em' }}>{v.plateNumber}</div>
                  <div className="chips">
                    <span className="pill pill-neutral"><Icon name="users" size={12} />{v.availableSeats} rider seats</span>
                    <span className="pill pill-neutral" style={{ textTransform: 'capitalize' }}>{v.fuelType}</span>
                    {v.acAvailable && <span className="pill pill-info"><Icon name="snow" size={12} />AC</span>}
                    <span className="pill pill-neutral">{v.totalRides} trips · {inr(v.totalEarnings)}</span>
                  </div>
                  {v.verificationStatus === 'rejected' && v.verificationNote && <div className="banner danger small"><Icon name="info" size={16} />{v.verificationNote}</div>}
                  <div className="between" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                    <span className="tiny faint">{docs}/3 documents uploaded</span>
                    <div className="row" style={{ gap: 6 }}>
                      <button className="btn btn-outline btn-sm" onClick={() => setDocsFor({ ...v })}><Icon name="edit" size={14} />Docs</button>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(v)}><Icon name="trash" size={14} /></button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

      <div className="banner info mt-24"><Icon name="info" />Vehicles can be used right away; verified ones get a “Docs verified” badge that riders trust. <Link to="/post">Offer a ride</Link></div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add a vehicle" subtitle="Details are shown to riders so they can recognise your vehicle." width={600}>
        <form onSubmit={add}>
          <label className="label">Type</label>
          <div className="grid mb-16" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {Object.entries(VEHICLE_ICON).map(([t, ic]) => (
              <button type="button" key={t} onClick={() => setForm({ ...form, type: t, capacity: t === 'bike' ? 2 : t === 'auto' ? 3 : t === 'suv' ? 7 : 5 })}
                className="card card-pad-sm col" style={{ alignItems: 'center', gap: 2, cursor: 'pointer', borderWidth: 1.5, borderColor: form.type === t ? 'var(--primary)' : undefined, background: form.type === t ? 'var(--primary-soft)' : undefined }}>
                <span style={{ fontSize: '1.5rem' }}>{ic}</span><span className="small bold" style={{ textTransform: 'capitalize' }}>{t}</span>
              </button>
            ))}
          </div>
          <div className="form-grid">
            <div className="field"><label className="label">Brand</label><input className="input" placeholder="Maruti, Honda…" value={form.brand} onChange={set('brand')} required /></div>
            <div className="field"><label className="label">Model</label><input className="input" placeholder="Swift, City…" value={form.model} onChange={set('model')} required /></div>
            <div className="field"><label className="label">Number plate</label><input className="input mono" placeholder="MP04AB1234" value={form.plateNumber} onChange={e => setForm({ ...form, plateNumber: e.target.value.toUpperCase() })} required /></div>
            <div className="field"><label className="label">Colour</label><input className="input" placeholder="White" value={form.color} onChange={set('color')} required /></div>
            <div className="field"><label className="label">Year</label><input className="input" type="number" min="1995" max={new Date().getFullYear() + 1} value={form.year} onChange={set('year')} required /></div>
            <div className="field"><label className="label">Fuel</label>
              <select className="input" value={form.fuelType} onChange={set('fuelType')}>{['petrol', 'diesel', 'cng', 'electric'].map(f => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}</select>
            </div>
            {!['bike', 'auto'].includes(form.type) && (
              <div className="field"><label className="label">Total seats (incl. driver)</label><input className="input" type="number" min="2" max="8" value={form.capacity} onChange={set('capacity')} required /></div>
            )}
            <div className="field between" style={{ alignSelf: 'end', height: 46 }}><span className="small bold">Air conditioning</span><Switch checked={form.acAvailable} onChange={c => setForm({ ...form, acAvailable: c })} /></div>
          </div>
          <div className="soft-card card-pad-sm small mb-16">Riders will see <b>{seatsFor(form.type, +form.capacity)}</b> available seat(s).</div>
          <details className="mb-16">
            <summary className="small bold" style={{ cursor: 'pointer', color: 'var(--primary)' }}>Upload documents now (optional — speeds up verification)</summary>
            <div className="grid g-3 mt-16" style={{ gap: 10 }}>
              <ImageUpload label="RC" value={form.rcImage} onChange={v => setForm({ ...form, rcImage: v })} />
              <ImageUpload label="Insurance" value={form.insuranceImage} onChange={v => setForm({ ...form, insuranceImage: v })} />
              <ImageUpload label="PUC" value={form.pollutionImage} onChange={v => setForm({ ...form, pollutionImage: v })} />
            </div>
          </details>
          <button className="btn btn-primary btn-lg btn-block" disabled={saving}>{saving ? <span className="spinner" /> : 'Add vehicle'}</button>
        </form>
      </Modal>

      <Modal open={!!docsFor} onClose={() => setDocsFor(null)} title="Vehicle documents" subtitle={docsFor ? `${docsFor.brand} ${docsFor.model} · ${docsFor.plateNumber}` : ''} width={600}>
        {docsFor && (
          <div className="stack">
            <div className="grid g-3" style={{ gap: 10 }}>
              <div><div className="label">Registration (RC)</div><ImageUpload label="Upload RC" value={docsFor.rcImage} onChange={v => setDocsFor({ ...docsFor, rcImage: v })} /></div>
              <div><div className="label">Insurance</div><ImageUpload label="Upload" value={docsFor.insuranceImage} onChange={v => setDocsFor({ ...docsFor, insuranceImage: v })} /></div>
              <div><div className="label">Pollution (PUC)</div><ImageUpload label="Upload" value={docsFor.pollutionImage} onChange={v => setDocsFor({ ...docsFor, pollutionImage: v })} /></div>
            </div>
            <div className="form-grid">
              <div className="field"><label className="label">Colour</label><input className="input" value={docsFor.color} onChange={e => setDocsFor({ ...docsFor, color: e.target.value })} /></div>
              <div className="field between" style={{ alignSelf: 'end', height: 46 }}><span className="small bold">Air conditioning</span><Switch checked={docsFor.acAvailable} onChange={c => setDocsFor({ ...docsFor, acAvailable: c })} /></div>
            </div>
            <button className="btn btn-primary btn-lg btn-block" onClick={saveDocs} disabled={saving}>{saving ? <span className="spinner" /> : 'Save changes'}</button>
          </div>
        )}
      </Modal>
    </div>
  )
}
