
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },

  server: {
    port: 5173,
    host: true,

    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },

  // In production the frontend calls the backend directly via VITE_API_URL.
  // Set VITE_API_URL in your Vercel environment variables to your Render URL.
  define: {
    __API_BASE__: JSON.stringify(process.env.VITE_API_URL || ''),
  },
});