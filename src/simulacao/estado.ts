import type { Papel } from '../menu'

// Só sessionStorage: a simulação vive na aba e some quando ela fecha.
const ATIVA = 'simulacao'
const PAPEL = 'simulacao-papel'
const CHAVES = [ATIVA, PAPEL, 'simulacao-banco']

export const simulacaoAtiva = () => globalThis.sessionStorage?.getItem(ATIVA) === '1'
export const papelSimulado = () => (sessionStorage.getItem(PAPEL) as Papel | null) ?? 'recepcao'
export const gravarPapelSimulado = (p: Papel) => sessionStorage.setItem(PAPEL, p)

// Recarregar troca o cliente do Supabase pela imitação (ou de volta) em todas as telas de uma vez.
export function entrarNaSimulacao(): void {
  sessionStorage.setItem(ATIVA, '1')
  sessionStorage.setItem(PAPEL, 'recepcao')
  location.hash = '#/'
  location.reload()
}

export function sairDaSimulacao(): void {
  CHAVES.forEach((k) => sessionStorage.removeItem(k))
  location.hash = '#/'
  location.reload()
}
