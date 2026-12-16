/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base relativa + HashRouter: funciona no GitHub Pages sem configurar 404.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] }, // skills instaladas em .agents/ trazem testes próprios
})
