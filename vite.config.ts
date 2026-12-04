import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const DATA_VERSION = String(Date.now())

export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    __DATA_VERSION__: JSON.stringify(DATA_VERSION),
  },
  server: {
    // 允许通过 localtunnel 的临时域名访问开发服务器，便于手机测试录音。
    allowedHosts: ['.loca.lt'],
  },
  preview: {
    allowedHosts: ['.loca.lt'],
  },
  build: {
    target: 'es2020',
    // 四部经典正文 + 《伤寒论》历代注文（396 条、约 35 万字）都随包发布：
    // 原始 JSON 约 2.5 MB，gzip 后约 820 KB。离线 PWA 首次安装后即缓存在本地。
    chunkSizeWarningLimit: 2800,
  },
})
