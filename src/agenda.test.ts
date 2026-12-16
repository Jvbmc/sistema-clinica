import { expect, test } from 'vitest'
import { horariosLivres, preencherDias, proximosDias, type Status } from './agenda'

const dia = '2030-03-04'
const antes = new Date('2030-03-03T12:00')
const ocupado = (de: string, ate: string, status: Status = 'agendado') => ({
  inicio: new Date(`${dia}T${de}`).toISOString(),
  fim: new Date(`${dia}T${ate}`).toISOString(),
  status,
})
const horas = (l: { inicio: Date }[]) => l.map((h) => h.inicio.toTimeString().slice(0, 5))

test('dia vazio tem 20 blocos de 30 min, das 08:00 às 17:30', () => {
  const l = horas(horariosLivres(dia, [], antes))
  expect(l).toHaveLength(20)
  expect(l[0]).toBe('08:00')
  expect(l.at(-1)).toBe('17:30')
})

test('tira os blocos que se sobrepõem, inclusive em parte', () => {
  const l = horas(horariosLivres(dia, [ocupado('09:00', '09:30'), ocupado('10:15', '10:45')], antes))
  expect(l).not.toContain('09:00')
  expect(l).not.toContain('10:00')
  expect(l).not.toContain('10:30')
  expect(l).toContain('09:30') // encosta no fim, não sobrepõe
  expect(l).toContain('11:00')
})

test('horário cancelado ou com falta volta a ficar livre', () => {
  const l = horas(horariosLivres(dia, [ocupado('09:00', '09:30', 'cancelado'), ocupado('10:00', '10:30', 'faltou')], antes))
  expect(l).toContain('09:00')
  expect(l).toContain('10:00')
})

test('não oferece horário que já passou', () => {
  const l = horas(horariosLivres(dia, [], new Date(`${dia}T12:10`)))
  expect(l[0]).toBe('12:30')
})
test('preenche os dias sem atendimento com zero, do mais antigo para hoje', () => {
  const r = preencherDias([{ dia: '2026-12-14', atendimentos: 3 }], 3, new Date(2026, 11, 15))
  expect(r).toEqual([
    { dia: '2026-12-13', atendimentos: 0 },
    { dia: '2026-12-14', atendimentos: 3 },
    { dia: '2026-12-15', atendimentos: 0 },
  ])
})

test('próximos dias pulam domingo e têm rótulo curto', () => {
  const dias = proximosDias('2026-12-19', 3) // sábado
  expect(dias.map((d) => d.dia)).toEqual(['2026-12-19', '2026-12-21', '2026-12-22'])
  expect(dias[1].rotulo).toBe('Seg, 21/12')
})
