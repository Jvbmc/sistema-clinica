import { expect, test } from 'vitest'
import { cpfValido } from '../cpf'
import { hojeLocal, limitesDoDia } from '../agenda'
import { gerarDados } from './dados'

const banco = gerarDados(new Date())

test('todos os CPFs gerados são válidos', () => {
  expect(banco.pacientes.every((p) => cpfValido(p.cpf as string))).toBe(true)
})

test('há 8 consultas hoje e as que aguardam têm triagem', () => {
  const [de, ate] = limitesDoDia(hojeLocal())
  const hoje = banco.agendamentos.filter((a) => (a.inicio as string) >= de && (a.inicio as string) < ate)
  expect(hoje).toHaveLength(8)
  for (const a of hoje.filter((a) => a.status === 'aguardando')) {
    expect(banco.triagens.some((t) => t.agendamento_id === a.id)).toBe(true)
  }
})
