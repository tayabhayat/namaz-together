import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@/styles/globals.css'
import { App } from '@/app/App'

const rootEl = document.getElementById('root')
if (!rootEl) {
  throw new Error('Root mount element #root was not found.')
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

