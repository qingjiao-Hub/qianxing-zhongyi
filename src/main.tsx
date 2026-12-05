import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { cleanupLegacyRecordings } from './lib/recordings'
import './index.css'

void cleanupLegacyRecordings()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).catch(() => {
      // 离线缓存不可用时，应用本身仍可正常使用。
    })
  })
}
