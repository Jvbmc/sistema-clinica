// "Reduzir movimento": sem React, para a página de apresentação também ler.
const CHAVE = 'reduzir-movimento'
export const prefereReduzir = () => globalThis.localStorage?.getItem(CHAVE) === '1'
export function gravarReduzir(sim: boolean) {
  localStorage.setItem(CHAVE, sim ? '1' : '0')
  document.documentElement.classList.toggle('reduzir', sim)
}
export const reduzido = () =>
  prefereReduzir() || (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
