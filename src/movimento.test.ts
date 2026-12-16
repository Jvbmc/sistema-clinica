import { afterEach, expect, test, vi } from 'vitest'
import { saudacao, semAcento } from './movimento'
import { avisar, fecharAviso, ouvirAviso, pausarAviso, type Aviso } from './aviso'

test('busca sem acento: "lu" acha "Lúcia"', () => {
  expect(semAcento('Lúcia Ferraz').includes(semAcento('lu'))).toBe(true)
  expect(semAcento('JOÃO')).toBe('joao')
})

test('saudação pela hora', () => {
  expect(saudacao(new Date(2026, 0, 1, 9))).toBe('Bom dia')
  expect(saudacao(new Date(2026, 0, 1, 14))).toBe('Boa tarde')
  expect(saudacao(new Date(2026, 0, 1, 20))).toBe('Boa noite')
})

afterEach(() => { fecharAviso(); vi.useRealTimers() })

test('aviso fica 6s e não some enquanto está pausado', () => {
  vi.useFakeTimers()
  let visto: Aviso = null
  const parar = ouvirAviso((a) => { visto = a })
  avisar('Chegada marcada.')
  vi.advanceTimersByTime(5900)
  expect(visto).not.toBeNull()
  pausarAviso(true)
  vi.advanceTimersByTime(10000)
  expect(visto).not.toBeNull()
  pausarAviso(false)
  vi.advanceTimersByTime(6000)
  expect(visto).toBeNull()
  parar()
})
