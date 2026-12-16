import { beforeEach, expect, test, vi } from 'vitest'
import { gravarBanco, lerBanco, type Banco } from './banco'
import { criarFrom, type Gatilhos } from './consulta'

let banco: Banco
let gravacoes: number
let erroAntes: { code: string; message: string } | null
const gatilhos: Gatilhos = { antes: () => erroAntes, depois: () => {} }
const from = (t: string) => criarFrom(banco, gatilhos, () => gravacoes++)(t)

beforeEach(() => {
  gravacoes = 0
  erroAntes = null
  banco = {
    perfis: [
      { id: 'm1', nome: 'Dr. A', papel: 'medico' },
      { id: 'r1', nome: 'Rita', papel: 'recepcao' },
    ],
    pacientes: [
      { id: 'p1', nome: 'Maria Oliveira' },
      { id: 'p2', nome: 'João Silva' },
    ],
    agendamentos: [
      { id: 'a1', paciente_id: 'p1', profissional_id: 'm1', inicio: '2026-12-15T11:00:00Z', status: 'aguardando' },
      { id: 'a2', paciente_id: 'p2', profissional_id: 'm1', inicio: '2026-12-15T12:00:00Z', status: 'agendado' },
      { id: 'a3', paciente_id: 'p2', profissional_id: 'm1', inicio: '2026-12-16T12:00:00Z', status: 'cancelado' },
    ],
    triagens: [{ id: 't1', agendamento_id: 'a1', risco: 'amarelo', queixa: 'Febre' }],
    atendimentos: [],
    exames: [],
    cid10: [],
    auditoria: [],
  }
})

test('select traz só as colunas pedidas', async () => {
  const { data, error } = await from('perfis').select('id, nome').eq('papel', 'medico')
  expect(error).toBeNull()
  expect(data).toEqual([{ id: 'm1', nome: 'Dr. A' }])
})

test('relações de um nível: objeto, e null quando não há triagem', async () => {
  const { data } = await from('agendamentos').select('id, pacientes(nome), triagens(risco, queixa)').order('inicio')
  const lista = data as Record<string, unknown>[]
  expect(lista[0]).toEqual({ id: 'a1', pacientes: { nome: 'Maria Oliveira' }, triagens: { risco: 'amarelo', queixa: 'Febre' } })
  expect(lista[1]).toEqual({ id: 'a2', pacientes: { nome: 'João Silva' }, triagens: null })
})

test('gte/lt em datas e order crescente e decrescente', async () => {
  const dia = await from('agendamentos').select('id').gte('inicio', '2026-12-15T00:00:00Z').lt('inicio', '2026-12-16T00:00:00Z').order('inicio', { ascending: false })
  expect(dia.data).toEqual([{ id: 'a2' }, { id: 'a1' }])
})

test('ilike sem diferenciar maiúsculas e in', async () => {
  expect((await from('pacientes').select('id').ilike('nome', '%MAR%')).data).toEqual([{ id: 'p1' }])
  expect((await from('agendamentos').select('id').in('status', ['agendado', 'cancelado'])).data).toEqual([{ id: 'a2' }, { id: 'a3' }])
  expect((await from('perfis').select('id').neq('papel', 'medico')).data).toEqual([{ id: 'r1' }])
})

test('ilike ignora acento (como unaccent no Postgres)', async () => {
  expect((await from('pacientes').select('id').ilike('nome', '%joao%')).data).toEqual([{ id: 'p2' }])
  expect((await from('pacientes').select('id').like('nome', '%Joao%')).data).toEqual([])
})

test('limit corta o resultado', async () => {
  expect((await from('agendamentos').select('id').order('inicio').limit(1)).data).toEqual([{ id: 'a1' }])
})

test('maybeSingle sem resultado é null sem erro; single sem resultado é erro', async () => {
  expect(await from('perfis').select('id').eq('id', 'x').maybeSingle()).toEqual({ data: null, error: null })
  const r = await from('perfis').select('id').eq('id', 'x').single()
  expect(r.data).toBeNull()
  expect(r.error).not.toBeNull()
})

test('insert com select().single() devolve id novo e grava', async () => {
  const { data, error } = await from('pacientes').insert({ nome: 'Nova' }).select('id').single()
  expect(error).toBeNull()
  expect(typeof (data as { id: string }).id).toBe('string')
  expect(banco.pacientes).toHaveLength(3)
  expect(gravacoes).toBe(1)
})

test('update com select e delete', async () => {
  const u = await from('agendamentos').update({ status: 'chegou' }).eq('id', 'a2').select('id')
  expect(u.data).toEqual([{ id: 'a2' }])
  expect(banco.agendamentos.find((a) => a.id === 'a2')!.status).toBe('chegou')
  await from('agendamentos').delete().eq('id', 'a3')
  expect(banco.agendamentos.map((a) => a.id)).toEqual(['a1', 'a2'])
  expect(gravacoes).toBe(2)
})

test('erro do gatilho impede a escrita', async () => {
  erroAntes = { code: '23P01', message: 'ocupado' }
  const r = await from('agendamentos').insert({ paciente_id: 'p1', profissional_id: 'm1', inicio: 'x', fim: 'y' })
  expect(r.error?.code).toBe('23P01')
  expect(banco.agendamentos).toHaveLength(3)
  expect(gravacoes).toBe(0)
})

test('relação desconhecida é erro explícito, nunca dado errado', async () => {
  const aviso = vi.spyOn(console, 'error').mockImplementation(() => {})
  const r = await from('agendamentos').select('id, xyz(nome)')
  expect(r.data).toBeNull()
  expect(r.error?.code).toBe('PGRST200')
  expect(aviso).toHaveBeenCalled()
  aviso.mockRestore()
})

test('gravarBanco e lerBanco ida e volta pelo sessionStorage', () => {
  const memoria = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => memoria.get(k) ?? null,
    setItem: (k: string, v: string) => memoria.set(k, v),
    removeItem: (k: string) => memoria.delete(k),
  })
  gravarBanco(banco)
  expect(lerBanco()).toEqual(banco)
  vi.unstubAllGlobals()
})

test('like diferencia maiúsculas (busca por CPF usa like)', async () => {
  banco.pacientes[0].cpf = '68666868813'
  expect((await from('pacientes').select('id').like('cpf', '686%')).data).toEqual([{ id: 'p1' }])
  expect((await from('pacientes').select('id').like('nome', '%MAR%')).data).toEqual([])
})
