import { createContext, useContext } from 'react'
import type { Papel } from './menu'

export type Perfil = { nome: string; papel: Papel }
export const PerfilCtx = createContext<Perfil>({ nome: '', papel: 'recepcao' })
export const usePerfil = () => useContext(PerfilCtx)

/** Como chamar a pessoa: "Dr. André", "Paulo", "Rita". */
export function chamar(nome: string) {
  const partes = nome.replace(/^Enf\.\s*/, '').split(' ')
  return /^Dra?\.$/.test(partes[0]) ? partes.slice(0, 2).join(' ') : partes[0]
}

export const iniciais = (nome: string) =>
  nome.replace(/^(Dra?|Enf)\.\s*/, '').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
