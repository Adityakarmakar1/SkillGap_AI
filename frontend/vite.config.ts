import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /api and /health are proxied to the FastAPI backend, so the frontend code
// uses relative URLs and there is no CORS/base-URL config to fiddle with.
const proxy = {
  '/api': 'http://localhost:8000',
  '/health': 'http://localhost:8000',
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
});
