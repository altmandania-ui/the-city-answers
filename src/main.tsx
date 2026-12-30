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

// an address that is not the site's own is answered with this same page (404.html): it opens on the page for that
const { BASE_URL } = import.meta.env
if (![BASE_URL, `${BASE_URL}index.html`, BASE_URL.replace(/\/$/, '')].includes(location.pathname)) history.replaceState(null, '', `${BASE_URL}#404`)

applyPalette(day)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
