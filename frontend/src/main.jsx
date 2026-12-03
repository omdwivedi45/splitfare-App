import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import { ThemeProvider } from './utils/ThemeContext'
import './styles/global.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <App />
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: 'var(--surface)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              borderRadius: '14px',
              boxShadow: 'var(--shadow-lg)',
              fontFamily: 'var(--font)',
              fontSize: '0.9rem',
              maxWidth: 420,
            },
            success: { iconTheme: { primary: '#12a150', secondary: '#fff' } },
            error: { iconTheme: { primary: '#e5484d', secondary: '#fff' } },
          }}
        />
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
)
