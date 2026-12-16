import { expect, test } from 'vitest'
import { destinoAntigo } from './landing'

test('link antigo do app (#/...) vai para app.html; âncoras da página ficam', () => {
  expect(destinoAntigo('#/agenda')).toBe('app.html#/agenda')
  expect(destinoAntigo('#/')).toBe('app.html#/')
  expect(destinoAntigo('#como-experimentar')).toBeNull()
  expect(destinoAntigo('')).toBeNull()
})

test('app instalado continua o mesmo e abre direto no app', async () => {
  const { readFileSync } = await import('node:fs')
  const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  expect(m.id).toBe('./') // mesma identidade de antes da mudança do start_url
  expect(m.start_url).toBe('./app.html')
})
