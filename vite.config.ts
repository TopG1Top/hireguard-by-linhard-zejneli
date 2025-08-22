import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/hireguard-by-linhard-zejneli/', // <- exakt dein Repo-Name
})
