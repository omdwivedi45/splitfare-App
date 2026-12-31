import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext(null)
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem('sf_theme') || 'light') // light | dark | system
  const [resolved, setResolved] = useState(() => document.documentElement.dataset.theme || 'light')

  useEffect(() => {
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && media().matches)
      const t = dark ? 'dark' : 'light'
      document.documentElement.dataset.theme = t
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#11151f' : '#5b48e0')
      setResolved(t)
    }
    apply()
    localStorage.setItem('sf_theme', mode)
    const mq = media()
    mq.addEventListener?.('change', apply)
    return () => mq.removeEventListener?.('change', apply)
  }, [mode])

  const toggle = () => setMode(resolved === 'dark' ? 'light' : 'dark')

  return <ThemeContext.Provider value={{ mode, setMode, theme: resolved, toggle }}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
