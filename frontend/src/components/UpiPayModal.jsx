import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { Modal } from './ui'
import Icon from './Icon'
import { inr, copyText, errMsg } from '../utils/helpers'

export default function UpiPayModal({ open, onClose, rideId, paymentId, onDone }) {
  const [info, setInfo] = useState(null)
  const [utr, setUtr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setInfo(null)
    api.post('/payments/initiate', { rideId, paymentId })
      .then(r => { setInfo(r.data); setUtr(r.data.upiTxnId || '') })
      .catch(err => { toast.error(errMsg(err, 'Could not start payment')); onClose() })
  }, [open, rideId, paymentId])

  const submit = async (e) => {
    e.preventDefault()
    if (!/^\d{12}$/.test(utr)) return toast.error('UTR must be exactly 12 digits')
    setBusy(true)
    try {
      await api.post('/payments/submit-reference', { paymentId: info.paymentId, upiTxnId: utr })
      toast.success('Submitted! The driver will confirm shortly.')
      onDone?.()
      onClose()
    } catch (err) { toast.error(errMsg(err)) } finally { setBusy(false) }
  }

  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent)

  return (
    <Modal open={open} onClose={onClose} title={info ? `Pay ${inr(info.amount)}` : 'Preparing payment…'} subtitle={info ? `Direct UPI to ${info.receiverName} · no fees, no middleman` : ''} width={440}>
      {!info ? <div className="center" style={{ height: 200 }}><span className="spinner spinner-lg" /></div>
      : info.status === 'paid' ? (
        <div className="banner success"><Icon name="check" />This payment is already confirmed.</div>
      ) : info.receiverUpiId ? (
        <div className="stack">
          {info.status === 'pending_confirmation' && <div className="banner info"><Icon name="clock" />UTR submitted — waiting for the driver to confirm.</div>}
          <div className="soft-card card-pad-sm" style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div style={{ background: '#fff', padding: 8, borderRadius: 14, flexShrink: 0 }}>
              <img src={`https://api.qrserver.com/v1/create-qr-code/?size=170x170&margin=0&data=${encodeURIComponent(info.upiLink)}`} alt="UPI QR code" width={130} height={130} />
            </div>
            <div className="grow">
              <div className="small bold mb-8">Scan with any UPI app</div>
              <div className="tiny muted">GPay · PhonePe · Paytm · BHIM</div>
              <button type="button" className="btn btn-outline btn-sm mt-16" onClick={async () => { await copyText(info.receiverUpiId); toast.success('UPI ID copied') }}>
                <Icon name="copy" size={15} /><span className="mono truncate" style={{ maxWidth: 140 }}>{info.receiverUpiId}</span>
              </button>
            </div>
          </div>
          {isMobile && <a href={info.upiLink} className="btn btn-grad btn-lg btn-block"><Icon name="zap" size={18} />Pay {inr(info.amount)} in UPI app</a>}
          <form onSubmit={submit}>
            <label className="label">After paying, enter the 12-digit UTR / reference number</label>
            <input className="input mono otp-input" style={{ letterSpacing: '0.25em' }} inputMode="numeric" placeholder="000000000000"
              value={utr} onChange={e => setUtr(e.target.value.replace(/\D/g, '').slice(0, 12))} />
            <div className="hint">Find it in your UPI app under transaction details.</div>
            <button className="btn btn-primary btn-block mt-16" disabled={busy || utr.length !== 12}>
              {busy ? <span className="spinner" /> : <Icon name="check" size={18} />}Submit payment proof
            </button>
          </form>
        </div>
      ) : (
        <div className="stack">
          <div className="banner warning"><Icon name="alert" />{info.receiverName} hasn't added a UPI ID yet.</div>
          <p className="muted small">You can pay in cash at drop-off — the driver will mark it as received. Or ask them to add their UPI ID in Profile.</p>
          {info.receiverPhone && <a href={`tel:${info.receiverPhone}`} className="btn btn-outline btn-block"><Icon name="phone" size={17} />Call {info.receiverName}</a>}
        </div>
      )}
    </Modal>
  )
}
