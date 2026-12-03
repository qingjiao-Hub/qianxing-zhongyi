import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    // 允许通过 localtunnel 的临时域名访问开发服务器，便于手机测试录音。
    allowedHosts: ['.loca.lt'],
  },
  preview: {
    allowedHosts: ['.loca.lt'],
  },
  build: {
    target: 'es2020',
    // 四部经典的正文都随包发布：伤寒论 398 条、金匮 520 条、内经 293 段、神农 355 条，
    // 合计约 1.26 MB 原始 JSON（gzip 后约 480 KB）。离线 PWA 首次安装后即缓存在本地。
    chunkSizeWarningLimit: 1800,
  },
})
