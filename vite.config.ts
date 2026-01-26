import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const resolveBase = (command: 'build' | 'serve') => {
  if (command === 'serve') {
    return '/'
  }
  return process.env.VITE_BASE ?? '/'
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: resolveBase(command),
  plugins: [react()],
}))
