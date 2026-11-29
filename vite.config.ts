import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react/jsx-runtime'],
          map: ['leaflet', 'react-leaflet', '@vis.gl/react-google-maps'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
