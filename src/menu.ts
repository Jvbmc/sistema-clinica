export type Papel = 'recepcao' | 'enfermagem' | 'medico' | 'paciente' | 'gestor'

export const NOME_PAPEL: Record<Papel, string> = {
  recepcao: 'Recepção',
  enfermagem: 'Enfermagem',
  medico: 'Médico',
  paciente: 'Paciente',
  gestor: 'Gestor',
}

export type ItemMenu = { caminho: string; rotulo: string }

// O menu só esconde telas; quem bloqueia de verdade é a RLS no banco.
export const MENU: Record<Papel, ItemMenu[]> = {
  recepcao: [
    { caminho: '/agenda', rotulo: 'Agenda do dia' },
    { caminho: '/pacientes', rotulo: 'Pacientes' },
    { caminho: '/agendar', rotulo: 'Novo agendamento' },
  ],
  enfermagem: [{ caminho: '/triagem', rotulo: 'Triagem' }],
  medico: [{ caminho: '/fila', rotulo: 'Fila de atendimento' }],
  paciente: [
    { caminho: '/consultas', rotulo: 'Minhas consultas' },
    { caminho: '/exames', rotulo: 'Meus exames' },
    { caminho: '/atendimentos', rotulo: 'Meus atendimentos' },
  ],
  gestor: [
    { caminho: '/indicadores', rotulo: 'Indicadores' },
    { caminho: '/usuarios', rotulo: 'Usuários' },
    { caminho: '/auditoria', rotulo: 'Auditoria' },
  ],
}

export const SENHA_DEMO = 'demo1234'
export const emailDemo = (papel: Papel) => `${papel}@demo.clinica`
