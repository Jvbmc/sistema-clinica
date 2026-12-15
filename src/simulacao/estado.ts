import type { Papel } from '../menu'

// O papel da simulação vive na aba (sessionStorage), como o banco.
const PAPEL = 'simulacao-papel'

export const papelSimulado = () => (globalThis.sessionStorage?.getItem(PAPEL) as Papel | null) ?? 'recepcao'
export const gravarPapelSimulado = (p: Papel) => sessionStorage.setItem(PAPEL, p)
