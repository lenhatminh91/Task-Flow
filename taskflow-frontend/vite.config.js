import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    // Forward /api to the backend, so phones on the same Wi-Fi can use the app
    // through http://<laptop-IP>:5173 without CORS problems.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
