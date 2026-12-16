// Aviso (toast) único do app: fica 6s, pausa enquanto o mouse ou o foco estão nele.
export type Aviso = { texto: string; desfazer?: () => void | Promise<void>; id: number } | null

const FICA_MS = 6000 // idosos leem com mais calma
let atual: Aviso = null
let tempo: ReturnType<typeof setTimeout> | undefined
let pausado = false
let id = 0
const ouvintes = new Set<(a: Aviso) => void>()

function emitir(a: Aviso) { atual = a; ouvintes.forEach((f) => f(a)) }
function agendar() {
  clearTimeout(tempo)
  tempo = setTimeout(() => { if (!pausado) emitir(null) }, FICA_MS)
}

export function avisar(texto: string, desfazer?: () => void | Promise<void>) {
  pausado = false // o foco pode ter sumido junto com o botão do aviso anterior
  emitir({ texto, desfazer, id: ++id })
  agendar()
}
export function pausarAviso(sim: boolean) { pausado = sim; if (!sim) agendar() }
export function fecharAviso() { clearTimeout(tempo); pausado = false; emitir(null) }
export function ouvirAviso(f: (a: Aviso) => void) { ouvintes.add(f); f(atual); return () => { ouvintes.delete(f) } }
