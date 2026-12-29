import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 后端地址不写死在构建产物里：运行时按 `?api=` > VITE_API_BASE > 默认值 解析，
// 见 src/api/base.ts。后端已开启 CORS，前端可直接跨域调用。
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
})
