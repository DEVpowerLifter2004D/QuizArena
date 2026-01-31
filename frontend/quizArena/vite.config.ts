import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/gamehub': {
  target: 'http://localhost:5034',
  changeOrigin: true,
  secure: false,
  ws: true,
  configure: (proxy, options) => {
    proxy.on('proxyReqWs', (proxyReq, req, socket, head) => {
      console.log('Vite proxy: WebSocket upgrade requested');
    });
    proxy.on('error', (err) => console.error('Proxy WS error:', err));
  }
},
      // Proxy API nếu cần
      '/rooms': {  // hoặc '/api' nếu bạn có base path
        target: 'http://localhost:5034',
        changeOrigin: true,
        secure: false
      }
    }
  }
})