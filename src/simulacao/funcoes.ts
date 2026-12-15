import { hojeLocal } from '../agenda'
import type { Banco, Linha } from './banco'
import type { Erro } from './consulta'

// Espelho das funções do banco real, com o mesmo formato de retorno.
type Resultado = { data: unknown; error: Erro | null }
const ok = (data: unknown): Resultado => ({ data, error: null })
const negado = (message: string): Resultado => ({ data: null, error: { code: '42501', message } })
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const porData = (col: string, desc = false) => (a: Linha, b: Linha) =>
  (String(a[col]) < String(b[col]) ? -1 : String(a[col]) > String(b[col]) ? 1 : 0) * (desc ? -1 : 1)

export function criarFuncoes(banco: Banco, usuario: () => string, aoGravar: () => void) {
  const papel = () => banco.perfis.find((p) => p.id === usuario())?.papel
  const auditar = (acao: string, tabela: string, registro_id: unknown) =>
    banco.auditoria.push({ id: crypto.randomUUID(), usuario_id: usuario(), acao, tabela, registro_id: String(registro_id), quando: new Date().toISOString() })

  const funcoes: Record<string, (a: Record<string, unknown>) => Resultado> = {
    abrir_prontuario({ p_paciente }) {
      if (papel() !== 'medico') return negado('Apenas médicos abrem prontuário.')
      auditar('abrir_prontuario', 'pacientes', p_paciente)
      aoGravar()
      const doPaciente = (t: string) => banco[t].filter((l) => l.paciente_id === p_paciente)
      const agendamentos = new Set(doPaciente('agendamentos').map((g) => g.id))
      return ok({
        paciente: banco.pacientes.find((p) => p.id === p_paciente) ?? null,
        atendimentos: doPaciente('atendimentos').sort(porData('criado_em', true)),
        triagens: banco.triagens.filter((t) => agendamentos.has(t.agendamento_id)).sort(porData('criada_em', true)),
        exames: doPaciente('exames').sort(porData('data')),
      })
    },

    cancelar_consulta({ p_agendamento }) {
      const meu = banco.pacientes.find((p) => p.usuario_id === usuario())?.id
      const ag = banco.agendamentos.find((a) => a.id === p_agendamento)
      if (!ag || !meu || ag.paciente_id !== meu || ag.status !== 'agendado' || (ag.inicio as string) <= new Date().toISOString())
        return negado('Consulta não encontrada ou não pode mais ser cancelada.')
      ag.status = 'cancelado'
      auditar('update', 'agendamentos', ag.id)
      aoGravar()
      return ok(null)
    },

    indicadores({ p_dias = 30 }) {
      if (papel() !== 'gestor') return negado('Apenas o gestor da clínica acessa isto.')
      const agora = new Date().toISOString()
      const desde = new Date(Date.now() - (p_dias as number) * 86_400_000).toISOString()
      const recentes = banco.agendamentos.filter((a) => (a.inicio as string) >= desde)
      const porDia = new Map<string, number>()
      for (const a of recentes.filter((a) => a.status === 'concluido')) {
        const dia = hojeLocal(new Date(a.inicio as string))
        porDia.set(dia, (porDia.get(dia) ?? 0) + 1)
      }
      const esperas = banco.atendimentos.flatMap((at) => {
        const g = recentes.find((a) => a.id === at.agendamento_id)
        if (at.adendo_de || !g?.chegada_em || (at.criado_em as string) <= (g.chegada_em as string)) return []
        return [(new Date(at.criado_em as string).getTime() - new Date(g.chegada_em as string).getTime()) / 60_000]
      })
      const riscos: Record<string, number> = {}
      for (const t of banco.triagens.filter((t) => (t.criada_em as string) >= desde)) riscos[t.risco as string] = (riscos[t.risco as string] ?? 0) + 1
      return ok({
        dias: p_dias,
        por_dia: [...porDia].sort().map(([dia, atendimentos]) => ({ dia, atendimentos })),
        consultas_passadas: recentes.filter((a) => (a.inicio as string) < agora && a.status !== 'cancelado').length,
        faltas: recentes.filter((a) => a.status === 'faltou').length,
        espera_media_min: esperas.length ? Math.round(esperas.reduce((s, n) => s + n, 0) / esperas.length) : null,
        riscos,
      })
    },

    auditoria_prontuarios() {
      if (papel() !== 'gestor') return negado('Apenas o gestor da clínica acessa isto.')
      return ok(
        banco.auditoria.filter((a) => a.acao === 'abrir_prontuario').sort(porData('quando', true)).slice(0, 200).map((a) => {
          const quem = banco.perfis.find((p) => p.id === a.usuario_id)
          return { quando: a.quando, quem: quem?.nome ?? null, papel: quem?.papel ?? null, paciente: banco.pacientes.find((p) => p.id === a.registro_id)?.nome ?? null }
        }),
      )
    },

    buscar_cid({ termo = '' }) {
      const bruto = semAcento(String(termo).trim())
      const codigo = String(termo).trim().toUpperCase().replace('.', '')
      if (bruto.length < 2) return ok([])
      const pelo = (c: Linha) => String(c.codigo).replace('.', '').startsWith(codigo)
      return ok(
        banco.cid10
          .filter((c) => pelo(c) || semAcento(String(c.descricao)).includes(bruto))
          .map((c) => ({ c, chave: [pelo(c) ? 0 : 1, semAcento(String(c.descricao)).startsWith(bruto) ? 0 : 1, String(c.descricao).length] }))
          .sort((a, b) => a.chave[0] - b.chave[0] || a.chave[1] - b.chave[1] || a.chave[2] - b.chave[2] || String(a.c.codigo).localeCompare(String(b.c.codigo)))
          .slice(0, 20)
          .map(({ c }) => c),
      )
    },

    contas_sem_papel: () => ok([]),
  }

  return async (nome: string, args: Record<string, unknown> = {}): Promise<Resultado> => {
    const f = funcoes[nome]
    if (!f) {
      console.error(`[simulação] função ${nome} não existe na simulação.`)
      return { data: null, error: { code: 'PGRST202', message: `Função ${nome} não existe.` } }
    }
    return f(args)
  }
}
