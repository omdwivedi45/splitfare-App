import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from './AuthContext'
import api from './api'

const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const navRef = useRef(navigate)
  navRef.current = navigate
  const socketRef = useRef(null)
  const listenersRef = useRef(new Map()) // event → Set<handler>
  const [connected, setConnected] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unread, setUnread] = useState(0)
  const activeChatRef = useRef(null) // rideId whose chat is open, to suppress toasts

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get('/notifications?limit=40')
      setNotifications(res.data.notifications)
      setUnread(res.data.unread)
    } catch { /* offline */ }
  }, [])

  useEffect(() => {
    if (!user) { setNotifications([]); setUnread(0); return }
    loadNotifications()

    const socket = io(import.meta.env.VITE_SOCKET_URL || window.location.origin, {
      transports: ['websocket', 'polling'],
      auth: { token: localStorage.getItem('sf_token') },
      reconnectionDelayMax: 8000,
    })
    socketRef.current = socket

    socket.on('connect', () => setConnected(true))
    socket.on('disconnect', () => setConnected(false))
    socket.on('connect_error', () => setConnected(false))

    socket.on('notification', (n) => {
      setNotifications(prev => [n, ...prev].slice(0, 60))
      setUnread(u => u + 1)
      const urgent = n.type === 'sos'
      toast(t => (
        <div onClick={() => { toast.dismiss(t.id); if (n.link) navRef.current(n.link) }} style={{ cursor: n.link ? 'pointer' : 'default' }}>
          <div style={{ fontWeight: 700 }}>{n.title}</div>
          {n.body && <div style={{ fontSize: '0.82rem', opacity: 0.8, marginTop: 2 }}>{n.body}</div>}
        </div>
      ), { duration: urgent ? 15000 : 5000, icon: urgent ? '🚨' : '🔔' })
      if (navigator.vibrate && urgent) navigator.vibrate([200, 100, 200])
    })

    socket.on('chat_message', (data) => {
      if (activeChatRef.current !== data.rideId && String(data.message?.sender?._id) !== String(user._id)) {
        toast(`${data.message.sender?.name}: ${data.message.text.slice(0, 60)}`, { icon: '💬', duration: 4000 })
      }
    })

    // Fan out every server event to page-level subscribers
    socket.onAny((event, ...args) => {
      listenersRef.current.get(event)?.forEach(h => h(...args))
    })

    return () => { socket.disconnect(); socketRef.current = null; setConnected(false) }
  }, [user?._id, loadNotifications])

  const emit = useCallback((event, data) => socketRef.current?.emit(event, data), [])

  const subscribe = useCallback((event, handler) => {
    if (!listenersRef.current.has(event)) listenersRef.current.set(event, new Set())
    listenersRef.current.get(event).add(handler)
    return () => listenersRef.current.get(event)?.delete(handler)
  }, [])

  const markRead = async (id) => {
    setNotifications(prev => prev.map(n => n._id === id ? { ...n, read: true } : n))
    setUnread(u => Math.max(0, u - 1))
    api.put(`/notifications/${id}/read`).catch(() => {})
  }
  const markAllRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    setUnread(0)
    api.put('/notifications/read-all').catch(() => {})
  }
  const clearAll = async () => {
    setNotifications([]); setUnread(0)
    api.delete('/notifications').catch(() => {})
  }
  const setActiveChat = (rideId) => { activeChatRef.current = rideId }

  return (
    <SocketContext.Provider value={{ connected, emit, subscribe, notifications, unread, markRead, markAllRead, clearAll, reload: loadNotifications, setActiveChat }}>
      {children}
    </SocketContext.Provider>
  )
}

export const useSocket = () => useContext(SocketContext)

// Subscribe to a socket event for the lifetime of a component.
export function useSocketEvent(event, handler) {
  const { subscribe } = useSocket()
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => subscribe(event, (...a) => ref.current(...a)), [event, subscribe])
}
