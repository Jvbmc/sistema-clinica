import { expect, test } from 'vitest'
import { cnsValido } from './cns'

test('aceita CNS definitivo e provisório, com ou sem espaços', () => {
  expect(cnsValido('123456789010000')).toBe(true) // definitivo, dígito 0
  expect(cnsValido('200000000010009')).toBe(true) // definitivo
  expect(cnsValido('898 0011 6066 0761')).toBe(true) // provisório, com espaços
  expect(cnsValido('700000000000005')).toBe(true) // provisório
})

test('recusa dígito errado, prefixo inválido e tamanho errado', () => {
  expect(cnsValido('898001160660762')).toBe(false)
  expect(cnsValido('123456789010001')).toBe(false)
  expect(cnsValido('300000000000000')).toBe(false) // 3 não é prefixo válido
  expect(cnsValido('000000000000000')).toBe(false)
  expect(cnsValido('89800116066076')).toBe(false) // 14 dígitos
  expect(cnsValido('')).toBe(false)
})
