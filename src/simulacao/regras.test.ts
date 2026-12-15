import { beforeEach, expect, test } from 'vitest'
import type { Papel } from '../menu'
import { hojeLocal } from '../agenda'
import { criarCliente } from './cliente'
import { gerarDados } from './dados'
import type { Banco, Linha } from './banco'

const MEDICO = '00000000-0000-0000-0000-000000000003'
const MARIA = '10000000-0000-0000-0000-000000000001'
let banco: Banco
let papel: Papel
let cli: ReturnType<typeof criarCliente>

beforeEach(() => {
  banco = gerarDados(new Date())
  papel = 'recepcao'
  cli = criarCliente(banco, () => papel, () => {})
})

const hojeAs = (h: string) => new Date(`${hojeLocal()}T${h}:00`).toISOString()
const maisMeiaHora = (iso: string) => new Date(new Date(iso).getTime() + 30 * 60_000).toISOString()

test('CPF repetido é 23505 e CPF inválido é 23514', async () => {
  const base = { nome: 'X', nascimento: '1990-01-01', sexo: 'F' }
  expect((await cli.from('pacientes').insert({ ...base, cpf: '68666868813' })).error?.code).toBe('23505')
  expect((await cli.from('pacientes').insert({ ...base, cpf: '11111111111' })).error?.code).toBe('23514')
})

test('horário ocupado do mesmo médico é 23P01; outro profissional pode', async () => {
  const inicio = hojeAs('08:15')
  const novo = { paciente_id: MARIA, inicio, fim: maisMeiaHora(inicio) }
  expect((await cli.from('agendamentos').insert({ ...novo, profissional_id: MEDICO })).error?.code).toBe('23P01')
  expect((await cli.from('agendamentos').insert({ ...novo, profissional_id: '00000000-0000-0000-0000-000000000001' })).error).toBeNull()
})

test('triagem leva a consulta para aguardando', async () => {
  papel = 'enfermagem'
  const chegou = banco.agendamentos.find((a) => a.status === 'chegou')!
  await cli.from('triagens').insert({ agendamento_id: chegou.id, queixa: 'Tosse', risco: 'verde' })
  expect(chegou.status).toBe('aguardando')
})

async function rascunho(): Promise<Linha> {
  papel = 'medico'
  const ag = banco.agendamentos.find((a) => a.status === 'aguardando')!
  const { data } = await cli.from('atendimentos').insert({ agendamento_id: ag.id, paciente_id: ag.paciente_id, medico_id: MEDICO, conduta: 'Repouso' }).select('id').single()
  return banco.atendimentos.find((a) => a.id === (data as Linha).id)!
}

test('assinar conclui a consulta e usa o horário da máquina', async () => {
  const at = await rascunho()
  const antes = Date.now()
  await cli.from('atendimentos').update({ assinado_em: '2000-01-01T00:00:00Z' }).eq('id', at.id)
  expect(new Date(at.assinado_em as string).getTime()).toBeGreaterThanOrEqual(antes)
  expect(banco.agendamentos.find((a) => a.id === at.agendamento_id)!.status).toBe('concluido')
})

test('atendimento assinado não muda; adendo é aceito', async () => {
  const at = await rascunho()
  await cli.from('atendimentos').update({ assinado_em: 'x' }).eq('id', at.id)
  expect((await cli.from('atendimentos').update({ conduta: 'outra' }).eq('id', at.id)).error?.code).toBe('42501')
  const adendo = await cli.from('atendimentos').insert({ paciente_id: at.paciente_id, medico_id: MEDICO, adendo_de: at.id, conduta: 'Correção' })
  expect(adendo.error).toBeNull()
})

test('adendo de atendimento não assinado é recusado', async () => {
  const at = await rascunho()
  const r = await cli.from('atendimentos').insert({ paciente_id: at.paciente_id, medico_id: MEDICO, adendo_de: at.id, conduta: 'x' })
  expect(r.error?.code).toBe('23514')
})

test('prontuário: só médico abre, e a abertura vai para a auditoria', async () => {
  expect((await cli.rpc('abrir_prontuario', { p_paciente: MARIA })).error?.code).toBe('42501')
  papel = 'medico'
  const r = await cli.rpc('abrir_prontuario', { p_paciente: MARIA })
  expect((r.data as { paciente: Linha }).paciente.nome).toBe('Maria Oliveira')
  papel = 'gestor'
  const aud = (await cli.rpc('auditoria_prontuarios')).data as Linha[]
  expect(aud[0]).toMatchObject({ quem: 'Dr. André Costa', papel: 'medico', paciente: 'Maria Oliveira' })
})

test('paciente cancela a consulta futura, mas não uma passada', async () => {
  papel = 'paciente'
  const futura = banco.agendamentos.find((a) => a.paciente_id === MARIA && a.status === 'agendado' && (a.inicio as string) > new Date().toISOString())!
  expect((await cli.rpc('cancelar_consulta', { p_agendamento: futura.id })).error).toBeNull()
  expect(futura.status).toBe('cancelado')
  const passada = banco.agendamentos.find((a) => a.paciente_id === MARIA && (a.inicio as string) < new Date().toISOString())!
  expect((await cli.rpc('cancelar_consulta', { p_agendamento: passada.id })).error?.code).toBe('42501')
})

test('buscar_cid acha cefaleia em R51 primeiro', async () => {
  const r = (await cli.rpc('buscar_cid', { termo: 'cefaleia' })).data as Linha[]
  expect(r[0].codigo).toBe('R51')
})

test('indicadores contam a falta e os atendimentos', async () => {
  papel = 'gestor'
  const d = (await cli.rpc('indicadores', { p_dias: 30 })).data as { faltas: number; por_dia: { atendimentos: number }[] }
  expect(d.faltas).toBe(1)
  expect(d.por_dia.reduce((s, p) => s + p.atendimentos, 0)).toBe(2)
})

test('função desconhecida é erro explícito', async () => {
  expect((await cli.rpc('nao_existe')).error?.code).toBe('PGRST202')
})

test('auth: sessão do papel atual', async () => {
  papel = 'medico'
  expect((await cli.auth.getSession()).data.session?.user.id).toBe(MEDICO)
})

test('médico e enfermagem vêm do usuário logado, como o default auth.uid() do banco', async () => {
  papel = 'medico'
  const ag = banco.agendamentos.find((a) => a.status === 'aguardando')!
  const { data } = await cli.from('atendimentos').insert({ agendamento_id: ag.id, paciente_id: ag.paciente_id }).select('medico_id').single()
  expect((data as Linha).medico_id).toBe(MEDICO)
  papel = 'enfermagem'
  const chegou = banco.agendamentos.find((a) => a.status === 'chegou')!
  const t = await cli.from('triagens').insert({ agendamento_id: chegou.id, queixa: 'x', risco: 'azul' }).select('feita_por').single()
  expect((t.data as Linha).feita_por).toBe('00000000-0000-0000-0000-000000000002')
})

test('paciente só enxerga o que é dele (as telas do portal contam com a RLS)', async () => {
  papel = 'paciente'
  const consultas = (await cli.from('agendamentos').select('paciente_id')).data as Linha[]
  expect(consultas.length).toBeGreaterThan(0)
  expect(consultas.every((c) => c.paciente_id === MARIA)).toBe(true)
  expect(((await cli.from('pacientes').select('id')).data as Linha[]).map((p) => p.id)).toEqual([MARIA])
  expect(((await cli.from('exames').select('paciente_id')).data as Linha[]).every((e) => e.paciente_id === MARIA)).toBe(true)
  expect(((await cli.from('atendimentos').select('assinado_em, paciente_id')).data as Linha[]).every((a) => a.paciente_id === MARIA && a.assinado_em)).toBe(true)
  expect((await cli.from('triagens').select('id')).data).toEqual([])
  papel = 'recepcao'
  expect(((await cli.from('agendamentos').select('id')).data as Linha[]).length).toBe(banco.agendamentos.length)
})

test('papel dos usuários fictícios não muda (a barra depende deles); registro pode', async () => {
  papel = 'gestor'
  const r = await cli.from('perfis').update({ papel: 'recepcao' }).eq('id', MEDICO).select('id')
  expect(r.error?.code).toBe('42501')
  expect(banco.perfis.find((p) => p.id === MEDICO)!.papel).toBe('medico')
  expect((await cli.from('perfis').update({ registro_profissional: 'CRM-SP 1' }).eq('id', MEDICO)).error).toBeNull()
})
