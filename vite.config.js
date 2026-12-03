import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/R-SCUAD_CAD_Progress_Tracker/',
  plugins: [react(), tailwindcss()],
})
