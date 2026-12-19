import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Plain Vite + React setup. No special config needed for Vercel / Netlify.
export default defineConfig({
  plugins: [react()],
});
