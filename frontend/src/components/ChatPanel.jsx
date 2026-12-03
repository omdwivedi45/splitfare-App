import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { useSocket, useSocketEvent } from '../utils/SocketContext'
import { fmtTime, errMsg, firstName } from '../utils/helpers'
import Icon from './Icon'

const QUICK = ["I'm at the pickup point 📍", 'Running 5 min late 🙏', 'On my way!', 'Where exactly are you?', 'Thanks for the ride! 🙌']

export default function ChatPanel({ rideId, me }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [typing, setTyping] = useState(false)
  const body = useRef(null)
  const lastTyped = useRef(0)
  const { emit, setActiveChat } = useSocket()

  useEffect(() => {
    setActiveChat(rideId)
    api.get(`/rides/${rideId}/messages`).then(r => setMessages(r.data.messages)).catch(() => {}).finally(() => setLoading(false))
    return () => setActiveChat(null)
  }, [rideId])

  useSocketEvent('chat_message', (data) => {
    if (data.rideId !== String(rideId)) return
    setMessages(m => m.some(x => x._id === data.message._id) ? m : [...m, data.message])
    setTyping(false)
  })
  useSocketEvent('typing', (d) => {
    if (d.rideId !== rideId || d.userId === me._id) return
    setTyping(true)
    clearTimeout(window.__sfTyping)
    window.__sfTyping = setTimeout(() => setTyping(false), 2500)
  })

  useEffect(() => { body.current?.scrollTo({ top: body.current.scrollHeight, behavior: 'smooth' }) }, [messages, typing])

  const send = async (t = text) => {
    const msg = t.trim()
    if (!msg) return
    setText('')
    try {
      const r = await api.post(`/rides/${rideId}/messages`, { text: msg })
      setMessages(m => m.some(x => x._id === r.data.message._id) ? m : [...m, r.data.message])
    } catch (err) { toast.error(errMsg(err)); setText(msg) }
  }

  const onType = (v) => {
    setText(v)
    if (Date.now() - lastTyped.current > 1500) { emit('typing', { rideId }); lastTyped.current = Date.now() }
  }

  return (
    <div className="chat">
      <div className="chat-body" ref={body}>
        {loading ? <div className="center" style={{ flex: 1 }}><span className="spinner" /></div>
          : messages.length === 0 ? <div className="center faint small" style={{ flex: 1, textAlign: 'center' }}>Say hi 👋 Coordinate pickup details here.</div>
          : messages.map(m => {
            const mine = String(m.sender?._id) === String(me._id)
            return (
              <div key={m._id} className={`bubble ${mine ? 'me' : 'them'}`}>
                {!mine && <div className="who">{firstName(m.sender?.name)}</div>}
                {m.text}
                <div className="at">{fmtTime(m.createdAt)}</div>
              </div>
            )
          })}
        {typing && <div className="bubble them faint small">typing…</div>}
      </div>
      <div className="quick-replies">
        {QUICK.map(q => <button key={q} className="chip" style={{ height: 30, fontSize: '0.76rem' }} onClick={() => send(q)}>{q}</button>)}
      </div>
      <form className="chat-input" onSubmit={e => { e.preventDefault(); send() }}>
        <input className="input" value={text} onChange={e => onType(e.target.value)} placeholder="Type a message…" maxLength={1000} />
        <button className="btn btn-primary" style={{ width: 46, padding: 0 }} disabled={!text.trim()} aria-label="Send"><Icon name="send" size={18} /></button>
      </form>
    </div>
  )
}
