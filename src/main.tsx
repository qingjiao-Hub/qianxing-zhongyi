import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { preloadApp } from './lib/preloadApp'
import { cleanupLegacyRecordings } from './lib/recordings'
import './index.css'

void cleanupLegacyRecordings()

const rootElement = document.getElementById('root')!
const hint = document.querySelector<HTMLElement>('.boot-loader__hint')

async function boot() {
  try {
    await preloadApp((done, total) => {
      if (hint) hint.textContent = `正在预载资源 ${done}/${total}…`
    })
  } catch {
    // 单个页面预载失败不阻塞进入；正式页面仍会按需加载。
  }
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void boot()

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).catch(() => {
      // 离线缓存不可用时，应用本身仍可正常使用。
    })
  })
}
