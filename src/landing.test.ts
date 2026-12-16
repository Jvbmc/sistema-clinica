import { expect, test } from 'vitest'
import { destinoAntigo } from './landing'

test('link antigo do app (#/...) vai para app.html; âncoras da página ficam', () => {
  expect(destinoAntigo('#/agenda')).toBe('app.html#/agenda')
  expect(destinoAntigo('#/')).toBe('app.html#/')
  expect(destinoAntigo('#como-experimentar')).toBeNull()
  expect(destinoAntigo('')).toBeNull()
})
