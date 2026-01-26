import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const resolveBase = (command: 'build' | 'serve') => {
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? ''
  const isUserSite = repo.endsWith('.github.io')

  if (command === 'build' && process.env.GITHUB_ACTIONS && repo) {
    return isUserSite ? '/' : `/${repo}/`
  }

  return '/'
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: resolveBase(command),
  plugins: [react()],
}))
