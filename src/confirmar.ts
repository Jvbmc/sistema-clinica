// Pergunta de confirmação com <dialog> nativo (foco preso, Esc fecha).
// O foco começa em "Voltar": um Enter sem querer não confirma nada.
type Pergunta = { titulo: string; texto: string; sim: string; perigo?: boolean }

export function confirmar({ titulo, texto, sim, perigo = false }: Pergunta): Promise<boolean> {
  const d = document.createElement('dialog')
  d.className = 'dialogo'
  d.setAttribute('aria-labelledby', 'dialogo-titulo')
  const h = Object.assign(document.createElement('h2'), { id: 'dialogo-titulo', textContent: titulo })
  const p = Object.assign(document.createElement('p'), { textContent: texto })
  const acoes = Object.assign(document.createElement('div'), { className: 'acoes' })
  const ok = Object.assign(document.createElement('button'), { className: `btn${perigo ? ' perigo' : ''}`, textContent: sim, value: 'sim' })
  const voltar = Object.assign(document.createElement('button'), { className: 'btn sec', textContent: 'Voltar', value: 'nao' })
  acoes.append(ok, voltar)
  d.append(h, p, acoes)
  document.body.append(d)
  return new Promise((resolver) => {
    for (const b of [ok, voltar]) b.onclick = () => d.close(b.value)
    d.onclose = () => {
      resolver(d.returnValue === 'sim')
      setTimeout(() => d.remove(), 200) // deixa a animação de saída terminar
    }
    d.showModal()
    voltar.focus()
  })
}
