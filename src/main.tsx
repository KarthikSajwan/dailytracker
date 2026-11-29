import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource/geist/latin-400.css'
import '@fontsource/geist/latin-500.css'
import '@fontsource/geist/latin-600.css'
import '@fontsource/geist-mono/latin-400.css'
import '@fontsource/geist-mono/latin-500.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './lib/install' // capture the install event before React mounts
import App from './App'
import { isConfigured, supabase } from './lib/supabase'
import './styles.css'

// Supabase email links (confirm / password reset) return tokens in the URL hash,
// which would collide with hash routing. Let Supabase consume them first.
const hash = window.location.hash
const isAuthRedirect = /access_token=|error_description=/.test(hash)
const isRecovery = /type=recovery/.test(hash)

async function start() {
  if (isAuthRedirect && isConfigured) {
    await supabase.auth.getSession()
    history.replaceState(null, '', window.location.pathname + (isRecovery ? '#/settings?reset=1' : '#/'))
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>,
  )
}
void start()
