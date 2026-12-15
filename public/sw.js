// Service worker do app instalável.
// Guarda só os arquivos do próprio site (o app). Respostas do Supabase — dados de saúde — nunca vão para o cache,
// para não ficarem no aparelho depois de sair da conta.
// shortcut: arquivos antigos com hash ficam no cache até o nome CACHE mudar; trocar a versão quando o cache crescer.
const CACHE = 'clinica-v1'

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

self.addEventListener('fetch', (e) => {
  const pedido = e.request
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== self.location.origin) return

  if (pedido.mode === 'navigate') {
    // Página: rede primeiro (sempre a versão nova); sem rede, a última guardada.
    e.respondWith(
      fetch(pedido)
        .then((r) => guardar(pedido, r))
        .catch(() => caches.match(pedido).then((r) => r || caches.match('./'))),
    )
    return
  }

  // Scripts, estilos e ícones: o nome traz o hash da versão, então o cache primeiro é seguro.
  e.respondWith(caches.match(pedido).then((r) => r || fetch(pedido).then((res) => guardar(pedido, res))))
})
