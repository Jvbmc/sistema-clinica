import { describe, expect, test } from 'vitest'
import { idade, ordenarFila, riscoPelaSeta, sugerirRisco, type Sinais } from './triagem'

const normal: Sinais = {
  pressao_sistolica: 120, pressao_diastolica: 80, freq_cardiaca: 75,
  freq_respiratoria: 16, temperatura: 36.5, saturacao: 98,
}
const risco = (mudanca: Sinais) => sugerirRisco({ ...normal, ...mudanca }).risco

test('sinais normais ficam azul', () => {
  expect(sugerirRisco(normal)).toEqual({ risco: 'azul', motivos: ['Sinais vitais sem alteração'] })
})

test('campos vazios não disparam regra', () => {
  expect(sugerirRisco({}).risco).toBe('azul')
  expect(sugerirRisco({ saturacao: null, temperatura: 39.5 }).risco).toBe('amarelo')
})

describe('saturação baixa', () => {
  test.each([
    [89, 'vermelho'], [90, 'amarelo'], [94, 'amarelo'], [95, 'azul'],
  ])('%i%% → %s', (saturacao, esperado) => expect(risco({ saturacao })).toBe(esperado))
})

describe('febre', () => {
  test.each([
    [37.7, 'azul'], [37.8, 'verde'], [38.9, 'verde'], [39, 'amarelo'], [40.9, 'amarelo'], [41, 'vermelho'], [34.9, 'vermelho'],
  ])('%f °C → %s', (temperatura, esperado) => expect(risco({ temperatura })).toBe(esperado))
})

describe('pressão', () => {
  test.each([
    [{ pressao_sistolica: 180 }, 'vermelho'],
    [{ pressao_diastolica: 120 }, 'vermelho'],
    [{ pressao_sistolica: 179, pressao_diastolica: 119 }, 'amarelo'],
    [{ pressao_sistolica: 160 }, 'amarelo'],
    [{ pressao_sistolica: 159, pressao_diastolica: 99 }, 'verde'],
    [{ pressao_sistolica: 139, pressao_diastolica: 89 }, 'azul'],
    [{ pressao_sistolica: 89, pressao_diastolica: 50 }, 'vermelho'],
  ] as [Sinais, string][])('%o → %s', (sinais, esperado) => expect(risco(sinais)).toBe(esperado))
})

test('frequências nos limites', () => {
  expect(risco({ freq_cardiaca: 131 })).toBe('vermelho')
  expect(risco({ freq_cardiaca: 130 })).toBe('amarelo')
  expect(risco({ freq_cardiaca: 39 })).toBe('vermelho')
  expect(risco({ freq_respiratoria: 31 })).toBe('vermelho')
  expect(risco({ freq_respiratoria: 25 })).toBe('amarelo')
  expect(risco({ freq_respiratoria: 21 })).toBe('verde')
})

test('vale o mais grave, com os motivos daquele nível', () => {
  const r = sugerirRisco({ ...normal, saturacao: 92, temperatura: 39.5, pressao_sistolica: 185 })
  expect(r.risco).toBe('vermelho')
  expect(r.motivos).toEqual(['Pressão muito alta (≥ 180/120)'])
  const a = sugerirRisco({ ...normal, saturacao: 92, temperatura: 39.5 })
  expect(a.motivos).toEqual(['Saturação entre 90% e 94%', 'Febre alta (≥ 39 °C)'])
})

test('idade conta o aniversário', () => {
  const hoje = new Date('2026-12-15T10:00')
  expect(idade('1968-12-15', hoje)).toBe(58)
  expect(idade('1968-12-16', hoje)).toBe(57)
})

test('fila do médico: em atendimento, depois risco, depois chegada', () => {
  const item = (id: string, risco: 'vermelho' | 'amarelo' | 'verde' | 'azul' | null, chegada: string, status = 'aguardando') =>
    ({ id, status, chegada_em: `2026-12-15T${chegada}:00Z`, triagem: risco ? { risco } : null })
  const fila = ordenarFila([
    item('verde-cedo', 'verde', '08:00'),
    item('sem-triagem', null, '07:00'),
    item('vermelho-tarde', 'vermelho', '09:30'),
    item('amarelo-2', 'amarelo', '09:00'),
    item('amarelo-1', 'amarelo', '08:30'),
    item('atendendo', 'azul', '09:45', 'em_atendimento'),
  ])
  expect(fila.map((i) => i.id)).toEqual(['atendendo', 'vermelho-tarde', 'amarelo-1', 'amarelo-2', 'verde-cedo', 'sem-triagem'])
})

test('setas percorrem as cores de risco em volta, como um grupo de opções', () => {
  expect(riscoPelaSeta('vermelho', 'ArrowRight')).toBe('amarelo')
  expect(riscoPelaSeta('vermelho', 'ArrowDown')).toBe('amarelo')
  expect(riscoPelaSeta('azul', 'ArrowRight')).toBe('vermelho')
  expect(riscoPelaSeta('vermelho', 'ArrowLeft')).toBe('azul')
  expect(riscoPelaSeta('verde', 'ArrowUp')).toBe('amarelo')
  expect(riscoPelaSeta('verde', 'Enter')).toBeNull()
})
