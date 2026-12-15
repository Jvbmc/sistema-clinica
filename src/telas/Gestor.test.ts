import { expect, test } from 'vitest'
import { preencherDias } from './Gestor'

test('preenche os dias sem atendimento com zero, do mais antigo para hoje', () => {
  const r = preencherDias([{ dia: '2026-12-14', atendimentos: 3 }], 3, new Date(2026, 11, 15))
  expect(r).toEqual([
    { dia: '2026-12-13', atendimentos: 0 },
    { dia: '2026-12-14', atendimentos: 3 },
    { dia: '2026-12-15', atendimentos: 0 },
  ])
})
