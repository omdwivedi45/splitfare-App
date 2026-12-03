import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../utils/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sf_user')) } catch { return null }
  })
  const [loading, setLoading] = useState(true)

  const persist = (u) => {
    setUser(u)
    if (u) localStorage.setItem('sf_user', JSON.stringify(u))
    else localStorage.removeItem('sf_user')
  }

  const refreshUser = useCallback(async () => {
    const res = await api.get('/auth/me')
    persist(res.data.user)
    return res.data.user
  }, [])

  useEffect(() => {
    if (localStorage.getItem('sf_token')) {
      refreshUser()
        .catch(err => {
          // Only drop the session on a real auth failure, not when the server is just unreachable.
          if (err.response?.status === 401) { localStorage.removeItem('sf_token'); persist(null) }
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [refreshUser])

  const login = async (emailOrPhone, password) => {
    const res = await api.post('/auth/login', { emailOrPhone, password })
    localStorage.setItem('sf_token', res.data.token)
    persist(res.data.user)
    return res.data.user
  }

  const register = async (data) => {
    const res = await api.post('/auth/register', data)
    localStorage.setItem('sf_token', res.data.token)
    persist(res.data.user)
    return res.data.user
  }

  const logout = () => {
    localStorage.removeItem('sf_token')
    persist(null)
  }

  const updateUser = (updates) => persist({ ...user, ...updates })

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
