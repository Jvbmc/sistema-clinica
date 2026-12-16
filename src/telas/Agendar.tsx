import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, CalendarCheck, MagnifyingGlass } from '@phosphor-icons/react'
import { supabase } from '../supabase'
import { formatarCpf } from '../cpf'
import { hojeLocal, hora, horariosLivres, limitesDoDia, proximosDias, type Status } from '../agenda'
import { buscarPacientes, listarMedicos, mensagemDeErro, pacientePorId, type Medico, type Paciente } from '../dados'
import { avisar } from '../aviso'
import { sair, useEntrada } from '../movimento'

const PASSOS = ['Paciente', 'Dia e horário', 'Confirmar']
type Horario = { inicio: Date; fim: Date }

export function Agendar() {
  const [params] = useSearchParams()
  const navegar = useNavigate()
  const [passo, setPasso] = useState(0)
  const [direcao, setDirecao] = useState(1)
  const [paciente, setPaciente] = useState<Paciente | null>(null)
  const [medicos, setMedicos] = useState<Medico[]>([])
  const [medicoId, setMedicoId] = useState('')
  const [dia, setDia] = useState(params.get('dia') && params.get('dia')! >= hojeLocal() ? params.get('dia')! : hojeLocal())
  const [livres, setLivres] = useState<Horario[] | null>(null)
  const [escolhido, setEscolhido] = useState<Horario | null>(null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const ocupado = useRef(false)
  const caixa = useEntrada<HTMLDivElement>(passo, direcao)
  const titulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    listarMedicos().then((m) => { setMedicos(m); if (m.length === 1) setMedicoId(m[0].id) }, () => setErro('Não foi possível carregar os profissionais.'))
    const id = params.get('paciente')
    if (id) pacientePorId(id).then((p) => { if (p) { setPaciente(p); setPasso(1) } })
  }, [])

  async function carregarHorarios() {
    setEscolhido(null)
    setLivres(null)
    if (!medicoId) return
    const [de, ate] = limitesDoDia(dia)
    const { data, error } = await supabase.from('agendamentos').select('inicio, fim, status')
      .eq('profissional_id', medicoId).gte('inicio', de).lt('inicio', ate)
    if (error) return setErro('Não foi possível carregar os horários.')
    setLivres(horariosLivres(dia, data as { inicio: string; fim: string; status: Status }[]))
  }
  useEffect(() => { carregarHorarios() }, [medicoId, dia])

  async function irPara(novo: number, mensagem = '') {
    if (ocupado.current) return
    ocupado.current = true
    const d = novo > passo ? 1 : -1
    await sair(caixa.current, d)
    setDirecao(d)
    setErro(mensagem) // o erro do passo anterior só aparece depois da troca
    setPasso(novo)
    ocupado.current = false
  }
  // o foco vai para o título do passo novo, para quem usa teclado ou leitor de tela
  useEffect(() => { if (passo || paciente) titulo.current?.focus() }, [passo])

  async function agendar() {
    if (!paciente || !escolhido) return
    setSalvando(true)
    const { error } = await supabase.from('agendamentos').insert({
      paciente_id: paciente.id, profissional_id: medicoId,
      inicio: escolhido.inicio.toISOString(), fim: escolhido.fim.toISOString(),
    })
    setSalvando(false)
    if (error) {
      carregarHorarios()
      return irPara(1, mensagemDeErro(error))
    }
    avisar(`Consulta de ${paciente.nome.split(' ')[0]} marcada para ${rotuloDia(dia)}, ${hora(escolhido.inicio)}.`)
    navegar(`/agenda?dia=${dia}`)
  }

  const dias = proximosDias(hojeLocal(), 6)
  const medico = medicos.find((m) => m.id === medicoId)
  return (
    <section>
      <h1>Novo agendamento</h1>
      <p className="sub">Três passos curtos. Dá para voltar a qualquer momento.</p>
      <ol className="passos" aria-label="Etapas">
        {PASSOS.map((p, i) => <li key={p} className={i < passo ? 'feito' : ''} aria-current={i === passo ? 'step' : undefined}>{p}</li>)}
      </ol>
      {erro && <p role="alert" className="erro">{erro}</p>}

      <div className="cartao">
        <div ref={caixa}>
          {passo === 0 && (
            <>
              <h2 ref={titulo} tabIndex={-1}>Para quem é a consulta?</h2>
              <BuscaPaciente escolhido={paciente} escolher={(p) => setPaciente(p)} />
              <div className="acoes">
                <button className="btn" disabled={!paciente} onClick={() => irPara(1)}>Continuar <ArrowRight aria-hidden className="ic" weight="bold" /></button>
              </div>
            </>
          )}

          {passo === 1 && (
            <>
              <h2 ref={titulo} tabIndex={-1}>Qual dia?</h2>
              {medicos.length > 1 && (
                <div className="opcoes" role="group" aria-label="Profissional" style={{ marginBottom: 16 }}>
                  {medicos.map((m) => <button key={m.id} className="opcao" aria-pressed={m.id === medicoId} onClick={() => setMedicoId(m.id)}>{m.nome}</button>)}
                </div>
              )}
              <div className="opcoes" role="group" aria-label="Dia">
                {dias.map((d) => <button key={d.dia} className="opcao" aria-pressed={d.dia === dia} onClick={() => setDia(d.dia)}>{d.rotulo}</button>)}
                <label className="campo" style={{ fontWeight: 400 }}>
                  <span className="sr">Outro dia</span>
                  <input type="date" value={dia} min={hojeLocal()} onChange={(e) => e.target.value && setDia(e.target.value)} />
                </label>
              </div>
              <h2 className="secao">Qual horário?</h2>
              {!medicoId ? <p className="fraco">Escolha o profissional.</p>
                : !livres ? <p className="fraco">Carregando…</p>
                  : livres.length === 0 ? <p className="fraco">Nenhum horário livre neste dia. Escolha outro dia.</p>
                    : (
                      <div className="opcoes" role="group" aria-label="Horário">
                        {livres.map((h) => (
                          <button key={h.inicio.toISOString()} className="opcao" aria-pressed={escolhido?.inicio.getTime() === h.inicio.getTime()} onClick={() => setEscolhido(h)}>
                            {hora(h.inicio)}
                          </button>
                        ))}
                      </div>
                    )}
              <div className="acoes">
                <button className="btn" disabled={!escolhido} onClick={() => irPara(2)}>Continuar <ArrowRight aria-hidden className="ic" weight="bold" /></button>
                <button className="btn texto" onClick={() => irPara(0)}>Voltar</button>
              </div>
            </>
          )}

          {passo === 2 && paciente && escolhido && (
            <>
              <h2 ref={titulo} tabIndex={-1}>Confira antes de marcar</h2>
              <p style={{ fontSize: 22, margin: 0 }}>
                <b>{paciente.nome}</b><br />
                {rotuloDia(dia)} às {hora(escolhido.inicio)}<br />
                {medico && <span className="fraco">com {medico.nome}</span>}
              </p>
              <div className="acoes">
                <button className="btn" disabled={salvando} onClick={agendar}><CalendarCheck aria-hidden className="ic" weight="bold" /> {salvando ? 'Marcando…' : 'Marcar consulta'}</button>
                <button className="btn texto" onClick={() => irPara(1)}>Voltar</button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

const rotuloDia = (dia: string) =>
  new Date(`${dia}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

function BuscaPaciente({ escolhido, escolher }: { escolhido: Paciente | null; escolher: (p: Paciente) => void }) {
  const [termo, setTermo] = useState(escolhido?.nome ?? '')
  const [lista, setLista] = useState<Paciente[] | null>(null)
  useEffect(() => {
    let vale = true
    const t = setTimeout(() => buscarPacientes(termo).then((l) => vale && setLista(l), () => vale && setLista([])), termo ? 200 : 0)
    return () => { vale = false; clearTimeout(t) }
  }, [termo])
  return (
    <>
      <label className="busca">
        <span className="sr">Buscar paciente por nome ou CPF</span>
        <MagnifyingGlass aria-hidden />
        <input type="search" value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Nome ou CPF" autoComplete="off" />
      </label>
      <div className="opcoes" role="group" aria-label="Pacientes encontrados" style={{ marginTop: 14 }}>
        {lista?.slice(0, 8).map((p) => (
          <button key={p.id} className="opcao" aria-pressed={escolhido?.id === p.id} onClick={() => escolher(p)}>
            <span>{p.nome}<br /><span className="fraco">CPF {formatarCpf(p.cpf)}</span></span>
          </button>
        ))}
        {lista?.length === 0 && <p className="fraco">Ninguém encontrado. Cadastre o paciente na tela Pacientes.</p>}
      </div>
    </>
  )
}
