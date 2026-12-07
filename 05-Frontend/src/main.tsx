import React from 'react'
import ReactDOM from 'react-dom/client'
// Fonts are bundled locally so the demo works without internet
import '@fontsource/noto-kufi-arabic/800.css'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import '@fontsource/ibm-plex-sans-arabic/700.css'
import './shared/theme.css'
import App from './App'

// After a redeploy an open tab may ask for a build file that no longer exists (e.g. the map chunk).
// Reload once to pick up the new build instead of failing; the guard stops a reload loop.
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (sessionStorage.getItem('hayyak.reloaded')) return
    sessionStorage.setItem('hayyak.reloaded', '1')
  } catch { /* private mode */ }
  e.preventDefault()
  window.location.reload()
})
window.addEventListener('load', () => { window.setTimeout(() => { try { sessionStorage.removeItem('hayyak.reloaded') } catch { /* ignore */ } }, 10000) })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
