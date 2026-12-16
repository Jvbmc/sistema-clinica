export type Status =
  | 'agendado' | 'chegou' | 'em_triagem' | 'aguardando' | 'em_atendimento' | 'concluido' | 'faltou' | 'cancelado'

export const NOME_STATUS: Record<Status, string> = {
  agendado: 'Agendado',
  chegou: 'Chegou',
  em_triagem: 'Em triagem',
  aguardando: 'Aguardando médico',
  em_atendimento: 'Em atendimento',
  concluido: 'Concluído',
  faltou: 'Faltou',
  cancelado: 'Cancelado',
}

// Horários que não ocupam a agenda (iguais ao WHERE da restrição agenda_sem_conflito no banco).
export const LIBERA_HORARIO: Status[] = ['cancelado', 'faltou']

// shortcut: expediente fixo de 08:00 às 18:00 em blocos de 30 min, no fuso do navegador;
// quando cada profissional tiver o próprio expediente, ler de uma tabela.
const ABRE = 8
const FECHA = 18
export const DURACAO_MIN = 30

/** Dia 'AAAA-MM-DD' no fuso local → limites em ISO para filtrar no banco. */
export function limitesDoDia(dia: string): [string, string] {
  const inicio = new Date(`${dia}T00:00`)
  const fim = new Date(inicio)
  fim.setDate(fim.getDate() + 1)
  return [inicio.toISOString(), fim.toISOString()]
}

export const hojeLocal = (agora = new Date()) =>
  `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`

export const hora = (iso: string | Date) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Blocos livres do dia: dentro do expediente, sem sobrepor horário ocupado e ainda não passados. */
export function horariosLivres(
  dia: string,
  ocupados: { inicio: string; fim: string; status: Status }[],
  agora = new Date(),
): { inicio: Date; fim: Date }[] {
  const ativos = ocupados
    .filter((o) => !LIBERA_HORARIO.includes(o.status))
    .map((o) => [new Date(o.inicio).getTime(), new Date(o.fim).getTime()])
  const livres = []
  for (let min = ABRE * 60; min + DURACAO_MIN <= FECHA * 60; min += DURACAO_MIN) {
    const inicio = new Date(`${dia}T00:00`)
    inicio.setMinutes(min)
    const fim = new Date(inicio.getTime() + DURACAO_MIN * 60_000)
    if (inicio <= agora) continue
    if (ativos.some(([a, b]) => inicio.getTime() < b && a < fim.getTime())) continue
    livres.push({ inicio, fim })
  }
  return livres
}

// Todos os dias do período, com zero onde não houve atendimento (dia vazio também é dado).
export function preencherDias(porDia: { dia: string; atendimentos: number }[], dias: number, hoje = new Date()) {
  const mapa = new Map(porDia.map((p) => [p.dia, p.atendimentos]))
  return Array.from({ length: dias }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (dias - 1 - i))
    const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { dia, atendimentos: mapa.get(dia) ?? 0 }
  })
}

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
/** `n` dias a partir de `dia` (inclusive), sem domingo, com rótulo "Seg, 21/12". */
export function proximosDias(dia: string, n: number) {
  const d = new Date(`${dia}T12:00`)
  const dias: { dia: string; rotulo: string }[] = []
  while (dias.length < n) {
    if (d.getDay() !== 0)
      dias.push({ dia: hojeLocal(d), rotulo: `${SEMANA[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` })
    d.setDate(d.getDate() + 1)
  }
  return dias
}
