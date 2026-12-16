import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { ArrowCounterClockwise, CaretDown, Info, ChartBar, Desk, Heartbeat, Leaf, Stethoscope, User } from '@phosphor-icons/react'
import { MENU, NOME_PAPEL, type Papel } from './menu'
import { iniciais, type Perfil } from './perfil'
import { gravarReduzir, prefereReduzir } from './movimento'
import { fecharAviso, ouvirAviso, pausarAviso, type Aviso as TAviso } from './aviso'
import { confirmar } from './confirmar'
import { recomecar, trocarPapel } from './simulacao'

const ICONE: Record<Papel, typeof Desk> = { recepcao: Desk, enfermagem: Heartbeat, medico: Stethoscope, paciente: User, gestor: ChartBar }

export function Topo({ perfil }: { perfil: Perfil }) {
  const itens = MENU[perfil.papel]
  const { pathname } = useLocation()
  const nav = useRef<HTMLElement>(null)
  const copia = useRef<HTMLUListElement>(null)
  const primeira = useRef(true)

  // A aba ativa é uma cópia "acesa" recortada no lugar certo: texto e fundo mudam juntos.
  useLayoutEffect(() => {
    const ativo = nav.current?.querySelector<HTMLElement>('.base a.active')
    const c = copia.current
    if (!c || !nav.current) return
    c.classList.toggle('parado', primeira.current)
    c.style.clipPath = ativo
      ? `inset(0 ${nav.current.offsetWidth - ativo.offsetLeft - ativo.offsetWidth}px 0 ${ativo.offsetLeft}px round 12px)`
      : 'inset(0 100% 0 0)'
    primeira.current = false
  }, [pathname, perfil.papel])

  // a letra carrega depois: recorta de novo quando ela chega
  useEffect(() => { document.fonts?.ready.then(() => window.dispatchEvent(new Event('resize'))) }, [])
  useEffect(() => {
    const ajustar = () => {
      const ativo = nav.current?.querySelector<HTMLElement>('.base a.active')
      if (!ativo || !copia.current || !nav.current) return
      copia.current.classList.add('parado')
      copia.current.style.clipPath = `inset(0 ${nav.current.offsetWidth - ativo.offsetLeft - ativo.offsetWidth}px 0 ${ativo.offsetLeft}px round 12px)`
    }
    window.addEventListener('resize', ajustar)
    return () => window.removeEventListener('resize', ajustar)
  }, [])

  return (
    <header>
      <span className="marca"><Leaf weight="fill" aria-hidden /> Clínica Bem-Estar</span>
      <nav className="abas" aria-label="Principal" ref={nav}>
        <ul className="base">
          {itens.map((i) => <li key={i.caminho}><NavLink to={i.caminho}>{i.rotulo}</NavLink></li>)}
        </ul>
        <ul className="copia" aria-hidden ref={copia}>
          {itens.map((i) => <li key={i.caminho}><span>{i.rotulo}</span></li>)}
        </ul>
      </nav>
      <MenuUsuario perfil={perfil} />
    </header>
  )
}

function MenuUsuario({ perfil }: { perfil: Perfil }) {
  const [aberto, setAberto] = useState(false)
  const [reduzir, setReduzir] = useState(prefereReduzir)
  const caixa = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); botao.current?.focus() } }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])

  async function recomecarTudo() {
    setAberto(false)
    if (await confirmar({ titulo: 'Recomeçar do zero?', texto: 'Tudo o que você fez nesta visita é apagado e os dados de exemplo voltam ao início.', sim: 'Sim, recomeçar', perigo: true }))
    { fecharAviso(); recomecar() }
  }

  return (
    <div className="quem" ref={caixa}>
      <button ref={botao} className="quem-btn" aria-expanded={aberto} aria-controls="menu-quem" onClick={() => setAberto(!aberto)}>
        <span className="iniciais" aria-hidden>{iniciais(perfil.nome)}</span>
        <span>{perfil.nome} <span className="papel-atual">· {NOME_PAPEL[perfil.papel]}</span></span>
        <CaretDown aria-hidden className="ic" />
      </button>
      <div className="menu" id="menu-quem" hidden={!aberto}>
        <p className="menu-rot" id="ver-como">Ver o sistema como</p>
        <div role="group" aria-labelledby="ver-como">
          {(Object.keys(MENU) as Papel[]).map((p) => {
            const Icone = ICONE[p]
            return (
              <button key={p} className="item" aria-current={p === perfil.papel} onClick={() => { setAberto(false); if (p !== perfil.papel) { fecharAviso(); trocarPapel(p) } }}>
                <Icone aria-hidden className="ic" /> {NOME_PAPEL[p]}
              </button>
            )
          })}
        </div>
        <hr />
        <label className="item">
          <input type="checkbox" checked={reduzir} onChange={(e) => { gravarReduzir(e.target.checked); setReduzir(e.target.checked) }} /> Reduzir movimento
        </label>
        <button className="item" onClick={recomecarTudo}><ArrowCounterClockwise aria-hidden className="ic" /> Recomeçar do zero</button>
        <a className="item" href="./"><Info aria-hidden className="ic" /> Sobre este projeto</a>
      </div>
    </div>
  )
}

export function Aviso() {
  const [aviso, setAviso] = useState<TAviso>(null)
  const ultimo = useRef<TAviso>(null) // o texto continua visível enquanto o aviso desce
  useEffect(() => ouvirAviso(setAviso), [])
  if (aviso) ultimo.current = aviso
  const a = aviso ?? ultimo.current
  return (
    <div className={`aviso${aviso ? ' mostra' : ''}`} role="status" aria-live="polite"
      onPointerEnter={() => pausarAviso(true)} onPointerLeave={() => pausarAviso(false)}
      onFocus={() => pausarAviso(true)} onBlur={() => pausarAviso(false)}>
      {/* key: o mesmo texto duas vezes seguidas é anunciado de novo */}
      <span key={a?.id} aria-hidden={!aviso}>{a?.texto}</span>
      {aviso?.desfazer && <button onClick={() => { document.getElementById('conteudo')?.focus({ preventScroll: true }); aviso.desfazer?.() }}>Desfazer</button>}
    </div>
  )
}
