import type { Papel } from '../menu'
import type { Banco } from './banco'
import { criarFrom, type Visivel } from './consulta'
import { criarFuncoes } from './funcoes'
import { criarGatilhos } from './regras'

// Um usuário fictício por papel, com os mesmos ids das contas de demonstração.
export const USUARIO_DO_PAPEL: Record<Papel, string> = {
  recepcao: '00000000-0000-0000-0000-000000000001',
  enfermagem: '00000000-0000-0000-0000-000000000002',
  medico: '00000000-0000-0000-0000-000000000003',
  paciente: '00000000-0000-0000-0000-000000000004',
  gestor: '00000000-0000-0000-0000-000000000005',
}

type Sessao = { user: { id: string } }
type Ouvinte = (evento: string, sessao: Sessao | null) => void
const ouvintes = new Set<Ouvinte>()
let sessaoAtual: () => Sessao | null = () => null

export function avisarTrocaDePapel(): void {
  for (const o of ouvintes) o('SIGNED_IN', sessaoAtual())
}

export function criarCliente(banco: Banco, papel: () => Papel, aoGravar: () => void, aoSair: () => void = () => {}) {
  const usuario = () => USUARIO_DO_PAPEL[papel()]
  sessaoAtual = () => ({ user: { id: usuario() } })

  // Paciente só lê o que é dele, como nas políticas da RLS; a equipe lê tudo (o menu já limita as telas).
  const visivel: Visivel = (tabela, l) => {
    if (papel() !== 'paciente') return true
    const meu = banco.pacientes.find((p) => p.usuario_id === usuario())?.id
    if (tabela === 'pacientes') return l.id === meu
    if (tabela === 'agendamentos' || tabela === 'exames') return l.paciente_id === meu
    if (tabela === 'atendimentos') return l.paciente_id === meu && !!l.assinado_em
    return tabela === 'perfis' || tabela === 'cid10'
  }

  return {
    from: criarFrom(banco, criarGatilhos(banco, usuario), aoGravar, visivel),
    rpc: criarFuncoes(banco, usuario, aoGravar),
    auth: {
      getSession: async () => ({ data: { session: sessaoAtual() }, error: null }),
      onAuthStateChange(cb: Ouvinte) {
        ouvintes.add(cb)
        return { data: { subscription: { unsubscribe: () => ouvintes.delete(cb) } } }
      },
      signInWithPassword: async () => ({ data: null, error: { code: 'simulacao', message: 'Use os botões de papel da simulação.' } }),
      signOut: async () => { aoSair(); return { error: null } },
    },
  }
}
