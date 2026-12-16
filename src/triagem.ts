// Classificação de risco sugerida a partir dos sinais vitais.
// Regra de estudo, inspirada em protocolos de acolhimento com classificação de risco;
// NÃO é um protocolo validado nem dispositivo médico. Quem decide é o enfermeiro.

export type Risco = 'vermelho' | 'amarelo' | 'verde' | 'azul'

export const NOME_RISCO: Record<Risco, string> = {
  vermelho: 'Vermelho · emergência',
  amarelo: 'Amarelo · urgente',
  verde: 'Verde · pouco urgente',
  azul: 'Azul · não urgente',
}

export type Sinais = {
  pressao_sistolica?: number | null
  pressao_diastolica?: number | null
  freq_cardiaca?: number | null
  freq_respiratoria?: number | null
  temperatura?: number | null
  saturacao?: number | null
}

export const ORDEM: Risco[] = ['vermelho', 'amarelo', 'verde', 'azul']

type Regra = [Risco, (s: Required<Sinais>) => boolean, string]

const v = (n: number | null | undefined) => (n ?? NaN) // NaN falha toda comparação: campo vazio não dispara regra

const REGRAS: Regra[] = [
  ['vermelho', (s) => v(s.saturacao) < 90, 'Saturação abaixo de 90%'],
  ['vermelho', (s) => v(s.pressao_sistolica) >= 180 || v(s.pressao_diastolica) >= 120, 'Pressão muito alta (≥ 180/120)'],
  ['vermelho', (s) => v(s.pressao_sistolica) < 90, 'Pressão baixa (sistólica < 90)'],
  ['vermelho', (s) => v(s.freq_cardiaca) > 130 || v(s.freq_cardiaca) < 40, 'Frequência cardíaca crítica'],
  ['vermelho', (s) => v(s.freq_respiratoria) > 30 || v(s.freq_respiratoria) < 8, 'Frequência respiratória crítica'],
  ['vermelho', (s) => v(s.temperatura) >= 41 || v(s.temperatura) < 35, 'Temperatura crítica'],

  ['amarelo', (s) => v(s.saturacao) < 95, 'Saturação entre 90% e 94%'],
  ['amarelo', (s) => v(s.pressao_sistolica) >= 160 || v(s.pressao_diastolica) >= 100, 'Pressão alta (≥ 160/100)'],
  ['amarelo', (s) => v(s.freq_cardiaca) > 110 || v(s.freq_cardiaca) < 50, 'Frequência cardíaca alterada'],
  ['amarelo', (s) => v(s.freq_respiratoria) >= 25, 'Respiração acelerada (≥ 25)'],
  ['amarelo', (s) => v(s.temperatura) >= 39, 'Febre alta (≥ 39 °C)'],

  ['verde', (s) => v(s.pressao_sistolica) >= 140 || v(s.pressao_diastolica) >= 90, 'Pressão elevada (≥ 140/90)'],
  ['verde', (s) => v(s.freq_cardiaca) > 100, 'Frequência cardíaca acima de 100'],
  ['verde', (s) => v(s.freq_respiratoria) > 20, 'Respiração acima de 20'],
  ['verde', (s) => v(s.temperatura) >= 37.8, 'Febre (≥ 37,8 °C)'],
]

/** Risco mais grave entre as regras que dispararam, e os motivos daquele nível. */
export function sugerirRisco(sinais: Sinais): { risco: Risco; motivos: string[] } {
  const s = sinais as Required<Sinais>
  for (const nivel of ORDEM.slice(0, 3)) {
    const motivos = REGRAS.filter(([r, teste]) => r === nivel && teste(s)).map(([, , m]) => m)
    if (motivos.length) return { risco: nivel, motivos }
  }
  return { risco: 'azul', motivos: ['Sinais vitais sem alteração'] }
}

export function idade(nascimento: string, hoje = new Date()): number {
  const n = new Date(nascimento + 'T00:00')
  let anos = hoje.getFullYear() - n.getFullYear()
  if (hoje < new Date(hoje.getFullYear(), n.getMonth(), n.getDate())) anos--
  return anos
}

/** Fila do médico: quem já está em atendimento primeiro, depois por risco e, no mesmo risco,
 *  por ordem de chegada. Sem triagem conta como azul. */
export function ordenarFila<T extends { status: string; chegada_em: string; triagem: { risco: Risco } | null }>(itens: T[]): T[] {
  const peso = (i: T) => (i.status === 'em_atendimento' ? -1 : ORDEM.indexOf(i.triagem?.risco ?? 'azul'))
  return [...itens].sort((a, b) => peso(a) - peso(b) || a.chegada_em.localeCompare(b.chegada_em))
}

// Setas num grupo de opções (radiogroup): andam pelas cores e dão a volta. Outras teclas: null.
export function riscoPelaSeta(atual: Risco, tecla: string): Risco | null {
  const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[tecla]
  if (!passo) return null
  return ORDEM[(ORDEM.indexOf(atual) + passo + ORDEM.length) % ORDEM.length]
}
