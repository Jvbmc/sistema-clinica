import { expect, test } from 'vitest'
import { MENU, type Papel } from './menu'

test('todo papel tem ao menos uma tela (o App redireciona para a primeira)', () => {
  for (const itens of Object.values(MENU)) expect(itens.length).toBeGreaterThan(0)
})

test('telas clínicas só aparecem para quem pode vê-las', () => {
  const quemVe = (caminho: string) =>
    (Object.keys(MENU) as Papel[]).filter((p) => MENU[p].some((i) => i.caminho === caminho))
  expect(quemVe('/triagem')).toEqual(['enfermagem'])
  expect(quemVe('/fila')).toEqual(['medico'])
  expect(quemVe('/auditoria')).toEqual(['gestor'])
})
