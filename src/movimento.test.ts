import { afterEach, expect, test, vi } from 'vitest'
import { focoPerdido, sair, saudacao, semAcento } from './movimento'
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

test('aviso novo não herda a pausa do anterior (Desfazer some com o foco nele)', () => {
  vi.useFakeTimers()
  let visto: Aviso = null
  const parar = ouvirAviso((a) => { visto = a })
  avisar('Chegada marcada.', () => {})
  pausarAviso(true) // foco no Desfazer; o botão some sem disparar blur
  avisar('Pronto, voltou para a agenda.')
  vi.advanceTimersByTime(6000)
  expect(visto).toBeNull()
  parar()
})

test('sair não lança se a animação for cancelada no meio', async () => {
  const cancelada = Promise.reject(new DOMException('cancelada', 'AbortError'))
  cancelada.catch(() => {})
  const el = { animate: () => ({ finished: cancelada }) } as unknown as Element
  await expect(sair(el)).resolves.toBeUndefined()
})

test('foco perdido: no corpo, fora da página ou dentro de algo escondido', () => {
  const corpo = {} as Element
  const el = (conectado: boolean, escondido: boolean) => ({ isConnected: conectado, closest: () => (escondido ? {} : null) }) as unknown as Element
  expect(focoPerdido(null, corpo)).toBe(true)
  expect(focoPerdido(corpo, corpo)).toBe(true)
  expect(focoPerdido(el(false, false), corpo)).toBe(true) // o botão sumiu
  expect(focoPerdido(el(true, true), corpo)).toBe(true) // item do menu que fechou
  expect(focoPerdido(el(true, false), corpo)).toBe(false)
})
