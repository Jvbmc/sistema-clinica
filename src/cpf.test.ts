import { expect, test } from 'vitest'
import { cpfValido } from './cpf'

test('aceita CPF válido, com ou sem máscara', () => {
  expect(cpfValido('11144477735')).toBe(true)
  expect(cpfValido('111.444.777-35')).toBe(true)
  expect(cpfValido('04644446084')).toBe(true) // começa com zero
})

test('recusa dígito verificador errado, tamanho errado e dígitos repetidos', () => {
  expect(cpfValido('11144477736')).toBe(false)
  expect(cpfValido('11144477725')).toBe(false)
  expect(cpfValido('1114447773')).toBe(false)
  expect(cpfValido('111444777350')).toBe(false)
  expect(cpfValido('00000000000')).toBe(false)
  expect(cpfValido('')).toBe(false)
})
