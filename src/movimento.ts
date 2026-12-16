// Movimento do app: curvas, "reduzir movimento" e as animações que o React não faz sozinho.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)'

export { gravarReduzir, prefereReduzir, reduzido } from './preferencias'
import { reduzido } from './preferencias'

export const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function saudacao(agora = new Date()) {
  const h = agora.getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

// Conteúdo sai (para cima, ou para o lado ao voltar/avançar um passo). Use antes de trocar o estado.
export async function sair(el: Element | null, direcao = 0) {
  if (!el) return
  const de = { opacity: 1, transform: 'none' }
  const para = reduzido() ? { opacity: 0, transform: 'none' }
    : { opacity: 0, transform: direcao ? `translateX(${-direcao * 24}px)` : 'translateY(-8px)' }
  // cancelada pela entrada seguinte: tudo bem, quem chamou segue em frente
  await el.animate([de, para], { duration: 140, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {})
}

// Conteúdo entra sempre que `chave` muda (par do `sair`).
export function useEntrada<T extends HTMLElement>(chave: unknown, direcao = 0) {
  const ref = useRef<T>(null)
  const primeira = useRef(true)
  useLayoutEffect(() => {
    if (primeira.current) { primeira.current = false; return }
    const el = ref.current
    if (!el) return
    const de = reduzido() ? { opacity: 0, transform: 'none' }
      : { opacity: 0, transform: direcao ? `translateX(${direcao * 24}px)` : 'translateY(10px)' }
    el.getAnimations().forEach((a) => a.cancel())
    el.animate([de, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT })
  }, [chave])
  return ref
}

// FLIP: as linhas (com data-chave) deslizam até o lugar novo; a que mudou acende e apaga devagar.
export function useFlip<T extends HTMLElement>(deps: unknown[], destaque?: string | null) {
  const ref = useRef<T>(null)
  const antes = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const lista = ref.current
    if (!lista) return
    const calmo = reduzido()
    const novas = new Map<string, number>()
    for (const li of Array.from(lista.children) as HTMLElement[]) {
      const k = li.dataset.chave
      if (!k) continue
      novas.set(k, li.offsetTop)
      if (k === destaque)
        li.animate([{ backgroundColor: '#d4e6d8' }, { backgroundColor: '#d4e6d8', offset: 0.3 }, { backgroundColor: 'var(--superficie)' }],
          { duration: 1600, easing: 'ease' })
      if (calmo || antes.current.size === 0) continue
      const velho = antes.current.get(k)
      if (velho === undefined) li.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT })
      else if (velho !== li.offsetTop) li.animate([{ transform: `translateY(${velho - li.offsetTop}px)` }, { transform: 'none' }], { duration: 300, easing: EASE_IN_OUT })
    }
    antes.current = novas
  }, deps)
  return ref
}

// Botão que some ou menu que fecha deixa o foco no vazio: quem usa teclado perderia o lugar.
export function focoPerdido(ativo: Element | null, corpo: Element) {
  return !ativo || ativo === corpo || !ativo.isConnected || !!ativo.closest('[hidden]')
}
// Depois de cada clique ou tecla (e das animações, ~400 ms), devolve o foco ao conteúdo se ele se perdeu.
export function vigiarFoco() {
  const ver = () => setTimeout(() => {
    if (focoPerdido(document.activeElement, document.body)) document.getElementById('conteudo')?.focus({ preventScroll: true })
  }, 400)
  document.addEventListener('click', ver, true)
  document.addEventListener('keydown', ver, true)
}

// Linha a destacar no próximo useFlip; apaga-se depois do brilho (1,6 s) para não brilhar de novo a cada atualização da lista.
export function useDestaque() {
  const [valor, setValor] = useState<string | null>(null)
  useEffect(() => {
    if (!valor) return
    const t = setTimeout(() => setValor(null), 1600)
    return () => clearTimeout(t)
  }, [valor])
  return [valor, setValor] as const
}
