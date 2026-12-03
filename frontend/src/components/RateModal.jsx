import { useState } from 'react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { Modal, Avatar, StarInput } from './ui'
import { errMsg } from '../utils/helpers'

const TAGS = ['On time', 'Safe driving', 'Friendly', 'Clean vehicle', 'Great conversation', 'Smooth payment']

export default function RateModal({ open, onClose, rideId, people, onDone }) {
  const [idx, setIdx] = useState(0)
  const [score, setScore] = useState(5)
  const [tags, setTags] = useState([])
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const person = people[idx]

  const next = () => {
    setScore(5); setTags([]); setComment('')
    if (idx + 1 < people.length) setIdx(idx + 1)
    else { setIdx(0); onDone?.(); onClose() }
  }

  const submit = async () => {
    setBusy(true)
    try {
      const text = [tags.join(' · '), comment].filter(Boolean).join(' — ')
      await api.post(`/rides/${rideId}/rate`, { toUserId: person._id, score, comment: text })
      toast.success(`Thanks for rating ${person.name.split(' ')[0]}!`)
      next()
    } catch (err) { toast.error(errMsg(err)) } finally { setBusy(false) }
  }

  if (!person) return null
  return (
    <Modal open={open} onClose={onClose} title="How was your ride?" subtitle={people.length > 1 ? `Rating ${idx + 1} of ${people.length}` : 'Your feedback keeps SplitFare safe'} width={440}>
      <div className="col" style={{ alignItems: 'center', gap: 10, textAlign: 'center' }}>
        <Avatar user={person} size={72} ring />
        <div className="bold" style={{ fontSize: '1.1rem' }}>{person.name}</div>
        <StarInput value={score} onChange={setScore} />
        <div className="chips" style={{ justifyContent: 'center' }}>
          {TAGS.map(t => <span key={t} className={`chip ${tags.includes(t) ? 'on' : ''}`} onClick={() => setTags(x => x.includes(t) ? x.filter(y => y !== t) : [...x, t])}>{t}</span>)}
        </div>
        <textarea className="input" placeholder="Anything else? (optional)" value={comment} onChange={e => setComment(e.target.value)} maxLength={200} style={{ minHeight: 70 }} />
        <div className="row" style={{ width: '100%' }}>
          <button className="btn btn-ghost grow" onClick={next}>Skip</button>
          <button className="btn btn-primary grow" onClick={submit} disabled={busy}>{busy ? <span className="spinner" /> : 'Submit rating'}</button>
        </div>
      </div>
    </Modal>
  )
}
