import { useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import { toLocalInput, fmtDay, fmtTime } from '../utils/helpers'

export const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const TIMES = ['06:00', '07:00', '08:00', '09:00', '10:00', '12:00', '14:00', '16:00', '17:00', '18:00', '19:00', '21:00']
const dayKey = (d) => toLocalInput(d).slice(0, 10)
const label12 = (t) => new Date(`2000-01-01T${t}`).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })

export function Month({ first, selected, onPick, isOn }) {
  const today = dayKey(new Date())
  const blanks = (first.getDay() + 6) % 7
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return (
    <>
      <div className="cal-month">{first.toLocaleDateString('en-IN', { month: 'long' })}</div>
      <div className="cal-week">
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const k = dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1, 12))
          return <button type="button" key={k} className={`cal-day ${(isOn ? k >= today && isOn(k) : k === selected) ? 'on' : ''}`} disabled={k < today} onClick={() => onPick(k)}>{i + 1}</button>
        })}
      </div>
    </>
  )
}

/** value / onChange use the datetime-local format "YYYY-MM-DDTHH:mm". */
export default function DateTimePicker({ value, onChange, className = 'field-btn', children }) {
  const [open, setOpen] = useState(false)
  const [day, setDay] = useState(value.slice(0, 10))
  const [time, setTime] = useState(value.slice(11, 16))

  const show = () => { setDay(value.slice(0, 10)); setTime(value.slice(11, 16)); setOpen(true) }
  const now = new Date()
  const isPast = (t) => new Date(`${day}T${t}`) < now
  const done = () => {
    // Never hand back a time that has already gone by
    const picked = new Date(`${day}T${time}`)
    onChange(toLocalInput(picked < now ? new Date(now.getTime() + 15 * 60000) : picked))
    setOpen(false)
  }

  return (
    <>
      <button type="button" className={className} onClick={show}>
        {children || <><Icon name="calendar" size={18} />{fmtDay(value)}, {fmtTime(value)}</>}
      </button>
      {open && createPortal(
        <div className="overlay" role="dialog" aria-modal="true">
          <div style={{ padding: '14px 14px 0' }}><button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><Icon name="x" /></button></div>
          <div className="overlay-body">
            <h2 style={{ fontSize: '1.3rem', margin: '10px 0 18px' }}>When are you going?</h2>
            <div className="cal-week faint">{WEEK.map(w => <span key={w}>{w}</span>)}</div>
            {[0, 1].map(i => <Month key={i} first={new Date(now.getFullYear(), now.getMonth() + i, 1)} selected={day} onPick={setDay} />)}
            <div className="bold" style={{ margin: '22px 0 10px' }}>Pick a time</div>
            <div className="slots">
              {TIMES.map(t => <button type="button" key={t} className={`slot ${time === t ? 'on' : ''}`} disabled={isPast(t)} onClick={() => setTime(t)}>{label12(t)}</button>)}
            </div>
            <label className="time-row">Or exact time<input type="time" value={time} onChange={e => e.target.value && setTime(e.target.value)} /></label>
          </div>
          <div style={{ padding: '10px 18px calc(14px + env(safe-area-inset-bottom))' }}><button type="button" className="btn btn-primary btn-lg btn-block" onClick={done}>Done</button></div>
        </div>, document.body)}
    </>
  )
}
