import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, PaperPlaneTilt } from '@phosphor-icons/react'
import { supabase } from '../supabase'
import { hojeLocal, hora, limitesDoDia } from '../agenda'
import { mensagemDeErro } from '../dados'
import { NOME_RISCO, ORDEM, idade, riscoPelaSeta, sugerirRisco, type Risco, type Sinais } from '../triagem'
import { ICONE_RISCO } from '../Risco'
import { avisar } from '../aviso'
import { chamar, usePerfil } from '../perfil'
import { saudacao, sair, useEntrada, useFlip } from '../movimento'

type Item = {
  id: string
  inicio: string
  status: 'chegou' | 'em_triagem'
  chegada_em: string
  pacientes: { nome: string; nascimento: string }
  perfis: { nome: string }
}

const espera = (desde: string) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(desde).getTime()) / 60_000))
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`
}

export function Triagem() {
  const perfil = usePerfil()
  const [fila, setFila] = useState<Item[] | null>(null)
  const [atual, setAtual] = useState<Item | null>(null)
  const [erro, setErro] = useState('')
  const lista = useFlip<HTMLUListElement>([fila])

  async function carregar() {
    const [de, ate] = limitesDoDia(hojeLocal())
    const { data, error } = await supabase
      .from('agendamentos')
      .select('id, inicio, status, chegada_em, pacientes(nome, nascimento), perfis(nome)')
      .in('status', ['chegou', 'em_triagem'])
      .gte('inicio', de)
      .lt('inicio', ate)
      .order('chegada_em')
    if (error) return setErro('Não foi possível carregar a lista.')
    setFila(data as unknown as Item[])
  }

  useEffect(() => {
    if (atual) return
    carregar()
    const t = setInterval(carregar, 30_000) // a recepção marca chegadas enquanto a tela fica aberta
    return () => clearInterval(t)
  }, [atual])

  async function triar(item: Item) {
    if (item.status === 'chegou') {
      const { error } = await supabase.from('agendamentos').update({ status: 'em_triagem' }).eq('id', item.id)
      if (error) return setErro(mensagemDeErro(error, 'Não foi possível começar a triagem.'))
    }
    setErro('')
    setAtual(item)
  }

  if (atual) return <FormularioTriagem key={atual.id} item={atual} fechar={() => setAtual(null)} />

  const n = fila?.length ?? 0
  return (
    <section>
      <h1>{saudacao()}, {chamar(perfil.nome)}</h1>
      <p className="sub" aria-live="polite">
        {fila === null ? 'Carregando…' : n ? `${n} ${n === 1 ? 'paciente espera' : 'pacientes esperam'} a triagem.` : 'Ninguém esperando agora.'}
      </p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <ul className="lista entrada" ref={lista}>
        {fila?.map((i) => (
          <li key={i.id} data-chave={i.id}>
            <span>
              <b style={{ fontSize: 21 }}>{i.pacientes.nome}</b><br />
              <span className="fraco">{idade(i.pacientes.nascimento)} anos · chegou às {hora(i.chegada_em)}, espera {espera(i.chegada_em)} · consulta às {hora(i.inicio)}</span>
            </span>
            <button className="btn" onClick={() => triar(i)}>{i.status === 'em_triagem' ? 'Continuar triagem' : 'Começar triagem'}</button>
          </li>
        ))}
        {fila?.length === 0 && <li className="vazio">Quando a recepção marcar uma chegada, o paciente aparece aqui.</li>}
      </ul>
    </section>
  )
}

const CAMPOS: { nome: keyof Sinais | 'peso' | 'altura'; rotulo: string; unidade: string; min: number; max: number; passo: number; opcional?: boolean }[] = [
  { nome: 'pressao_sistolica', rotulo: 'Pressão (máxima)', unidade: 'mmHg', min: 40, max: 300, passo: 1 },
  { nome: 'pressao_diastolica', rotulo: 'Pressão (mínima)', unidade: 'mmHg', min: 20, max: 200, passo: 1 },
  { nome: 'freq_cardiaca', rotulo: 'Batimentos', unidade: 'por minuto', min: 20, max: 250, passo: 1 },
  { nome: 'freq_respiratoria', rotulo: 'Respiração', unidade: 'por minuto', min: 4, max: 80, passo: 1 },
  { nome: 'temperatura', rotulo: 'Temperatura', unidade: '°C', min: 30, max: 45, passo: 0.1 },
  { nome: 'saturacao', rotulo: 'Saturação', unidade: '%', min: 50, max: 100, passo: 1 },
  { nome: 'peso', rotulo: 'Peso', unidade: 'kg, opcional', min: 0.5, max: 400, passo: 0.1, opcional: true },
  { nome: 'altura', rotulo: 'Altura', unidade: 'm, opcional', min: 0.3, max: 2.5, passo: 0.01, opcional: true },
]
const PASSOS = ['Queixa', 'Sinais vitais', 'Classificação']

function FormularioTriagem({ item, fechar }: { item: Item; fechar: () => void }) {
  const [passo, setPasso] = useState(0)
  const [direcao, setDirecao] = useState(1)
  const [valores, setValores] = useState<Record<string, string>>({})
  const [queixa, setQueixa] = useState('')
  const [escolhido, setEscolhido] = useState<Risco | null>(null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const caixa = useEntrada<HTMLDivElement>(passo, direcao)
  const titulo = useRef<HTMLHeadingElement>(null)
  const ocupado = useRef(false)

  const numero = (campo: string) => (valores[campo] ? Number(valores[campo].replace(',', '.')) : null)
  const sinais = Object.fromEntries(CAMPOS.map((c) => [c.nome, numero(c.nome)]))
  const sugestao = sugerirRisco(sinais)
  const risco = escolhido ?? sugestao.risco

  async function irPara(novo: number) {
    if (ocupado.current) return
    const form = caixa.current?.querySelector('form')
    if (novo > passo && form && !form.reportValidity()) return // campo obrigatório ou número fora da faixa
    ocupado.current = true
    const d = novo > passo ? 1 : -1
    await sair(caixa.current, d)
    setDirecao(d)
    setPasso(novo)
    ocupado.current = false
  }
  useEffect(() => { if (passo) titulo.current?.focus() }, [passo])

  async function enviar() {
    setSalvando(true)
    const { error } = await supabase.from('triagens').insert({ agendamento_id: item.id, ...sinais, queixa: queixa.trim(), risco })
    setSalvando(false)
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível registrar a triagem.'))
    avisar(`${item.pacientes.nome.split(' ')[0]} foi para a fila do médico.`)
    fechar()
  }

  return (
    <section>
      <button className="btn texto voltar" onClick={fechar}><ArrowLeft aria-hidden className="ic" weight="bold" /> Voltar para a lista</button>
      <h1>Triagem de {item.pacientes.nome}</h1>
      <p className="sub">{idade(item.pacientes.nascimento)} anos · chegou às {hora(item.chegada_em)} · consulta às {hora(item.inicio)} com {item.perfis.nome}</p>
      <ol className="passos" aria-label="Etapas">
        {PASSOS.map((p, i) => <li key={p} className={i < passo ? 'feito' : ''} aria-current={i === passo ? 'step' : undefined}>{p}</li>)}
      </ol>
      {erro && <p role="alert" className="erro">{erro}</p>}

      <div className="cartao">
        <div ref={caixa}>
          {passo === 0 && (
            <form onSubmit={(e) => { e.preventDefault(); irPara(1) }}>
              <label className="campo">
                <span ref={titulo} tabIndex={-1}>O que trouxe {item.pacientes.nome.split(' ')[0]} hoje?</span>
                <small>Escreva com as palavras do paciente.</small>
                <textarea required value={queixa} onChange={(e) => setQueixa(e.target.value)} autoFocus />
              </label>
              <div className="acoes"><button className="btn" type="submit">Continuar <ArrowRight aria-hidden className="ic" weight="bold" /></button></div>
            </form>
          )}

          {passo === 1 && (
            <form onSubmit={(e) => { e.preventDefault(); irPara(2) }}>
              <h2 ref={titulo} tabIndex={-1}>Sinais vitais</h2>
              <div className="grade2">
                {CAMPOS.map((c) => (
                  <label key={c.nome} className="campo">
                    <span>{c.rotulo} <small>{c.unidade}</small></span>
                    <input type="number" inputMode="decimal" min={c.min} max={c.max} step={c.passo}
                      value={valores[c.nome] ?? ''} onChange={(e) => setValores({ ...valores, [c.nome]: e.target.value })} />
                  </label>
                ))}
              </div>
              <div className="acoes">
                <button className="btn" type="submit">Continuar <ArrowRight aria-hidden className="ic" weight="bold" /></button>
                <button className="btn texto" type="button" onClick={() => irPara(0)}>Voltar</button>
              </div>
            </form>
          )}

          {passo === 2 && (
            <>
              <div className={`sugestao r-${sugestao.risco}`} aria-live="polite">
                <b>Sugestão: {NOME_RISCO[sugestao.risco]}</b>
                <ul>{sugestao.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
              </div>
              <h2 ref={titulo} tabIndex={-1} id="classificacao">Classificação final</h2>
              <p className="fraco" style={{ marginTop: -6 }}>Quem decide é você. A sugestão é uma regra de estudo, não um dispositivo médico.</p>
              <div className="opcoes" role="radiogroup" aria-labelledby="classificacao" onKeyDown={(e) => {
                const novo = riscoPelaSeta(risco, e.key)
                if (!novo) return
                e.preventDefault()
                setEscolhido(novo)
                e.currentTarget.querySelector<HTMLElement>(`[data-risco=${novo}]`)?.focus()
              }}>
                {ORDEM.map((r) => {
                  const Icone = ICONE_RISCO[r]
                  return (
                    <button key={r} type="button" role="radio" data-risco={r} aria-checked={risco === r} tabIndex={risco === r ? 0 : -1}
                      className={`opcao risco-op r-${r}`} onClick={() => setEscolhido(r)}>
                      <Icone aria-hidden className="ic" weight="bold" />{NOME_RISCO[r]}
                    </button>
                  )
                })}
              </div>
              {escolhido && escolhido !== sugestao.risco && <p className="fraco">Você mudou a sugestão ({NOME_RISCO[sugestao.risco]}).</p>}
              <div className="acoes">
                <button className="btn" disabled={salvando} onClick={enviar}><PaperPlaneTilt aria-hidden className="ic" weight="bold" /> {salvando ? 'Enviando…' : 'Enviar para o médico'}</button>
                <button className="btn texto" onClick={() => irPara(1)}>Voltar</button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
