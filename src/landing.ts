// Página de apresentação: sem React. Só leva links antigos ao app e decide se o vídeo toca sozinho.
import '@fontsource/atkinson-hyperlegible-next/400.css'
import '@fontsource/atkinson-hyperlegible-next/700.css'
import './tokens.css'
import './landing.css'

// Antes, o app ficava no endereço principal: "#/agenda" e afins agora moram em app.html.
export function destinoAntigo(hash: string): string | null {
  return hash.startsWith('#/') ? `app.html${hash}` : null
}

if (typeof location !== 'undefined') {
  const destino = destinoAntigo(location.hash)
  if (destino) location.replace(destino)
}

// o vídeo só toca sozinho para quem não pediu menos movimento
if (typeof document !== 'undefined' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const video = document.querySelector('video')
  video?.play().catch(() => {}) // navegador pode recusar; os controles continuam lá
}
