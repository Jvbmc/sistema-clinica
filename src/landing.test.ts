import { expect, test } from 'vitest'
import { destinoAntigo } from './landing'
import manifesto from '../public/manifest.webmanifest?raw'

test('link antigo do app (#/...) vai para app.html; âncoras da página ficam', () => {
  expect(destinoAntigo('#/agenda')).toBe('app.html#/agenda')
  expect(destinoAntigo('#/')).toBe('app.html#/')
  expect(destinoAntigo('#como-experimentar')).toBeNull()
  expect(destinoAntigo('')).toBeNull()
})

test('app instalado continua o mesmo e abre direto no app', () => {
  const m = JSON.parse(manifesto)
  expect(m.id).toBe('./') // mesma identidade de antes da mudança do start_url
  expect(m.start_url).toBe('./app.html')
})
