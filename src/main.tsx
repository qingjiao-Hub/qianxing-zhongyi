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
  // 先让页面可交互，再把页面 chunk 和检索数据放到后台预载。
  // 学习页已常驻主包，进入学习不再等待路由 chunk。
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  window.setTimeout(() => {
    void preloadApp()
  }, 50)
  if (hint) hint.textContent = '正在载入…'
}

void boot()

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).catch(() => {
      // 离线缓存不可用时，应用本身仍可正常使用。
    })
  })
}
