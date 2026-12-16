// Página de apresentação: sem React. Só leva links antigos ao app e decide se o vídeo toca sozinho.
import '@fontsource/atkinson-hyperlegible-next/400.css'
import '@fontsource/atkinson-hyperlegible-next/700.css'
import './tokens.css'
import './landing.css'
import { reduzido } from './preferencias'

// Antes, o app ficava no endereço principal: "#/agenda" e afins agora moram em app.html.
export function destinoAntigo(hash: string): string | null {
  return hash.startsWith('#/') ? `app.html${hash}` : null
}

if (typeof location !== 'undefined') {
  const destino = destinoAntigo(location.hash)
  if (destino) location.replace(destino)
}

// o vídeo só toca sozinho para quem não pediu menos movimento no aparelho
if (typeof document !== 'undefined' && !reduzido()) {
  const video = document.querySelector('video')
  video?.play().catch(() => {}) // navegador pode recusar; os controles continuam lá
}

// Links internos rolam até o alvo sem deixar "#" no endereço.
if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]')
  const alvo = a && document.getElementById(a.hash.slice(1))
  if (!alvo) return
  e.preventDefault()
  alvo.scrollIntoView()
  alvo.focus({ preventScroll: true })
})
