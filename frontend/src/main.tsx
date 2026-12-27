import '@fontsource-variable/geist'
import '@fontsource/sofia-sans-extra-condensed/600.css'
import '@fontsource/sofia-sans-extra-condensed/800.css'
import '@fontsource-variable/readex-pro'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
