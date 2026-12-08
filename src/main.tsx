import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applyPalette, day } from './theme'
import '@fontsource/karantina/400.css'
import '@fontsource/karantina/700.css'
import '@fontsource/playpen-sans-hebrew/400.css'
import '@fontsource/playpen-sans-hebrew/600.css'
import '@fontsource/playpen-sans-hebrew/800.css'
import './styles.css'

applyPalette(day)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
