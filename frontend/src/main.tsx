import '@fontsource-variable/sofia-sans'
import '@fontsource/sofia-sans-extra-condensed/600.css'
import '@fontsource/sofia-sans-extra-condensed/800.css'
import '@fontsource-variable/readex-pro'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './index.css'

async function start() {
  // Written out here instead of using IS_DEMO, so that the build for the real server sees that
  // this part can never run and leaves the demo data out.
  if (import.meta.env.VITE_API_MODE !== 'live') {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledFrame: 'bypass', quiet: true })
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void start()
