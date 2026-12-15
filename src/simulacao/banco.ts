// Banco da simulação: tabelas como listas, guardadas só na aba (sessionStorage).
export type Linha = Record<string, unknown>
export type Banco = Record<string, Linha[]>

const CHAVE = 'simulacao-banco'

export function lerBanco(): Banco | null {
  const texto = globalThis.sessionStorage?.getItem(CHAVE)
  return texto ? (JSON.parse(texto) as Banco) : null
}

export function gravarBanco(b: Banco): void {
  globalThis.sessionStorage?.setItem(CHAVE, JSON.stringify(b))
}
