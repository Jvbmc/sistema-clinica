import { cpfValido } from '../cpf'
import { cnsValido } from '../cns'
import { LIBERA_HORARIO, type Status } from '../agenda'
import type { Banco, Linha } from './banco'
import type { Erro, Gatilhos } from './consulta'
import { USUARIOS_FICTICIOS } from './dados'

// Espelho dos checks e triggers do banco real (migrações em supabase/migrations).
const AUDITADAS = ['perfis', 'pacientes', 'agendamentos', 'triagens', 'atendimentos', 'exames']
const e = (code: string, message: string): Erro => ({ code, message })

export function criarGatilhos(banco: Banco, usuario: () => string): Gatilhos {
  const outras = (tabela: string, nova: Linha) => (banco[tabela] ?? []).filter((l) => l.id !== nova.id)

  return {
    antes(tabela, op, nova, antiga) {
      // default auth.uid() das colunas de autoria
      if (op === 'insert' && nova) {
        if (tabela === 'atendimentos') nova.medico_id ??= usuario()
        if (tabela === 'triagens') nova.feita_por ??= usuario()
      }

      // a barra de papéis depende do papel de cada usuário fictício
      if (tabela === 'perfis' && antiga && USUARIOS_FICTICIOS.includes(String(antiga.id)) &&
          (op === 'delete' || nova?.papel !== antiga.papel))
        return e('42501', 'Na simulação, o papel de cada pessoa fica fixo.')

      if (tabela === 'pacientes' && nova) {
        if (!cpfValido(String(nova.cpf ?? ''))) return e('23514', 'CPF inválido.')
        if (nova.cns && !cnsValido(String(nova.cns))) return e('23514', 'CNS inválido.')
        if (outras('pacientes', nova).some((p) => p.cpf === nova.cpf || (nova.cns && p.cns === nova.cns)))
          return e('23505', 'CPF ou CNS já cadastrado.')
      }

      if (tabela === 'agendamentos' && nova && !LIBERA_HORARIO.includes(nova.status as Status)) {
        const ocupado = outras('agendamentos', nova).some(
          (a) => a.profissional_id === nova.profissional_id && !LIBERA_HORARIO.includes(a.status as Status) &&
            (a.inicio as string) < (nova.fim as string) && (nova.inicio as string) < (a.fim as string),
        )
        if (ocupado) return e('23P01', 'Horário ocupado.')
      }

      if (tabela === 'atendimentos') {
        if (antiga?.assinado_em) return e('42501', 'Atendimento assinado não pode ser alterado; registre um adendo.')
        if (nova?.adendo_de) {
          const original = banco.atendimentos.find((a) => a.id === nova.adendo_de)
          if (!original?.assinado_em || original.paciente_id !== nova.paciente_id)
            return e('23514', 'Adendo só de atendimento assinado do mesmo paciente.')
        }
        // a hora da assinatura é sempre a do "servidor"
        if (nova?.assinado_em) nova.assinado_em = new Date().toISOString()
      }
      return null
    },

    depois(tabela, op, linha) {
      const agendamento = (id: unknown) => banco.agendamentos.find((a) => a.id === id)
      if (tabela === 'triagens' && op === 'insert') {
        const ag = agendamento(linha.agendamento_id)
        if (ag) ag.status = 'aguardando'
      }
      if (tabela === 'atendimentos' && op !== 'delete' && linha.assinado_em && linha.agendamento_id) {
        const ag = agendamento(linha.agendamento_id)
        if (ag) ag.status = 'concluido'
      }
      if (AUDITADAS.includes(tabela)) {
        banco.auditoria.push({
          id: crypto.randomUUID(), usuario_id: usuario(), acao: op, tabela,
          registro_id: String(linha.id), quando: new Date().toISOString(),
        })
      }
    },
  }
}
