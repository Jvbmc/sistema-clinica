// Service worker do app instalável.
// Guarda só os arquivos do próprio site. Os dados da simulação ficam na aba (sessionStorage), nunca no cache;
// pedidos a outros endereços (como um backend de verdade) passam direto, sem cache.
// shortcut: arquivos antigos com hash ficam no cache até o nome CACHE mudar; trocar a versão quando o cache crescer.
const CACHE = 'clinica-v4'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

function guardar(pedido, resposta) {
  if (resposta.ok) {
    const copia = resposta.clone()
    caches.open(CACHE).then((c) => c.put(pedido, copia))
  }
  return resposta
}

// sem rede e sem cópia guardada: uma página curta em vez do erro do navegador
const offline = () => new Response(
  '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Sem internet</title>' +
  '<body style="font:19px/1.5 system-ui;padding:2rem;background:#f7f3ec;color:#2b2a26"><h1>Sem internet</h1>' +
  '<p>Esta página ainda não foi guardada neste aparelho. Conecte-se e tente de novo.</p>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
)

self.addEventListener('fetch', (e) => {
  const pedido = e.request
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== self.location.origin) return

  if (pedido.mode === 'navigate') {
    // Página: rede primeiro (sempre a versão nova); sem rede, a última guardada dela mesma.
    e.respondWith(
      fetch(pedido)
        .then((r) => guardar(pedido, r))
        .catch(() => caches.match(pedido, { ignoreSearch: true }).then((r) => r || offline())),
    )
    return
  }

  // Scripts, estilos e ícones: o nome traz o hash da versão, então o cache primeiro é seguro.
  e.respondWith(caches.match(pedido).then((r) => r || fetch(pedido).then((res) => guardar(pedido, res))))
})
