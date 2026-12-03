// src/utils/api.js
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
})

api.interceptors.request.use(config => {
  const token = localStorage.getItem('sf_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Session expired → back to login. (A wrong password on the login form is also a 401,
// so auth endpoints are excluded — otherwise the page would reload and lose the error.)
api.interceptors.response.use(
  res => res,
  err => {
    const url = err.config?.url || ''
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/change-password')
    if (err.response?.status === 401 && !isAuthCall && localStorage.getItem('sf_token')) {
      localStorage.removeItem('sf_token')
      localStorage.removeItem('sf_user')
      if (!window.location.pathname.startsWith('/login')) window.location.href = '/login?expired=1'
    }
    return Promise.reject(err)
  }
)

export default api
