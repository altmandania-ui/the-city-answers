// a tab that was open while the site was updated asks for files that are gone: it is loaded again, once
addEventListener('vite:preloadError', (e) => {
  if (Date.now() - Number(sessionStorage.getItem('reloaded') ?? 0) < 60000) return
  e.preventDefault()
  sessionStorage.setItem('reloaded', String(Date.now()))
  location.reload()
})

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applyPalette, day } from './theme'
import '@fontsource/heebo/400.css'
import '@fontsource/heebo/500.css'
import '@fontsource/heebo/700.css'
import './styles.css'

applyPalette(day)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
