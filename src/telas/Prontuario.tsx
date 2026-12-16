import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { hora } from '../agenda'
import { mensagemDeErro, type Paciente } from '../dados'
import { idade, type Risco } from '../triagem'
import { ArrowLeft, MagnifyingGlass, Plus, Signature, X } from '@phosphor-icons/react'
import { EtiquetaRisco } from '../Risco'
import { avisar } from '../aviso'
import { confirmar } from '../confirmar'
import { GraficoExame } from '../GraficoExame'
import type { ItemFila } from './Fila'

type Atendimento = {
  id: string
  agendamento_id: string | null
  paciente_id: string
  medico_id: string
  anamnese: string
  exame_fisico: string
  conduta: string
  cids: string[]
  adendo_de: string | null
  criado_em: string
  assinado_em: string | null
}
type TriagemReg = {
  id: string
  agendamento_id: string
  pressao_sistolica: number | null
  pressao_diastolica: number | null
  freq_cardiaca: number | null
  freq_respiratoria: number | null
  temperatura: number | null
  saturacao: number | null
  peso: number | null
  altura: number | null
  queixa: string
  risco: Risco
  criada_em: string
}
type Exame = { id: string; nome: string; valor: number; unidade: string; referencia: string | null; data: string }
type Dados = { paciente: Paciente; atendimentos: Atendimento[]; triagens: TriagemReg[]; exames: Exame[] }

const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const dataBR = (d: string) => new Date(d.length === 10 ? d + 'T00:00' : d).toLocaleDateString('pt-BR')

function sinaisTexto(t: TriagemReg) {
  return [
    t.pressao_sistolica && `PA ${t.pressao_sistolica}/${t.pressao_diastolica ?? '?'}`,
    t.freq_cardiaca && `FC ${t.freq_cardiaca}`,
    t.freq_respiratoria && `FR ${t.freq_respiratoria}`,
    t.temperatura && `T ${String(t.temperatura).replace('.', ',')} °C`,
    t.saturacao && `Sat ${t.saturacao}%`,
    t.peso && `${String(t.peso).replace('.', ',')} kg`,
    t.altura && `${String(t.altura).replace('.', ',')} m`,
  ].filter(Boolean).join(' · ')
}

export function Prontuario({ item, eu, voltar }: { item: ItemFila; eu: string; voltar: () => void }) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [nomes, setNomes] = useState<Map<string, string>>(new Map())
  const [cids, setCids] = useState<Map<string, string>>(new Map())
  const [adendoDe, setAdendoDe] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    // Toda abertura passa por abrir_prontuario, que grava quem abriu e quando (LGPD).
    supabase.rpc('abrir_prontuario', { p_paciente: item.paciente_id }).then(async ({ data, error }) => {
      if (error) return setErro(mensagemDeErro(error, 'Não foi possível abrir o prontuário.'))
      const d = data as Dados
      setDados(d)
      const ids = [...new Set(d.atendimentos.map((a) => a.medico_id))]
      const { data: perfis } = await supabase.from('perfis').select('id, nome').in('id', ids)
      setNomes(new Map((perfis ?? []).map((p) => [p.id, p.nome])))
      lembrarCids(d.atendimentos.flatMap((a) => a.cids))
    })
  }, [item.paciente_id])

  async function lembrarCids(codigos: string[]) {
    const faltam = [...new Set(codigos)].filter((c) => !cids.has(c))
    if (!faltam.length) return
    const { data } = await supabase.from('cid10').select('codigo, descricao').in('codigo', faltam)
    setCids((m) => new Map([...m, ...(data ?? []).map((c) => [c.codigo, c.descricao] as [string, string])]))
  }

  function guardar(a: Atendimento) {
    setDados((d) => d && { ...d, atendimentos: [a, ...d.atendimentos.filter((x) => x.id !== a.id)] })
    lembrarCids(a.cids)
  }

  if (erro) return (<section><p role="alert" className="erro">{erro}</p><button className="btn sec" onClick={voltar}>Voltar para a fila</button></section>)
  if (!dados) return <p className="carregando">Abrindo prontuário…</p>

  const p = dados.paciente
  const triagemHoje = dados.triagens.find((t) => t.agendamento_id === item.id)
  const rascunho = dados.atendimentos.find((a) => a.agendamento_id === item.id && !a.assinado_em && a.medico_id === eu)
  const jaAssinado = dados.atendimentos.some((a) => a.agendamento_id === item.id && a.assinado_em && !a.adendo_de)
  const principais = dados.atendimentos.filter((a) => !a.adendo_de && a.id !== rascunho?.id)
  const adendos = (id: string) => dados.atendimentos.filter((a) => a.adendo_de === id).sort((a, b) => a.criado_em.localeCompare(b.criado_em))

  const porData = new Map<string, Exame[]>()
  for (const e of dados.exames) porData.set(e.data, [...(porData.get(e.data) ?? []), e])
  const porNome = new Map<string, Exame[]>()
  for (const e of dados.exames) porNome.set(e.nome, [...(porNome.get(e.nome) ?? []), e])

  type Evento = { quando: string; chave: string; conteudo: React.ReactNode }
  const eventos: Evento[] = [
    ...principais.map((a) => ({
      quando: a.assinado_em ?? a.criado_em,
      chave: a.id,
      conteudo: (
        <CartaoAtendimento
          a={a} medico={nomes.get(a.medico_id)} cids={cids}
          adendos={adendos(a.id)} nomes={nomes}
          podeAdendo={!!a.assinado_em && a.medico_id === eu}
          abrirAdendo={() => setAdendoDe(a.id)}
        >
          {adendoDe === a.id && (
            <FormularioAtendimento
              titulo="Adendo"
              base={{ paciente_id: p.id, adendo_de: a.id }}
              aoSalvar={(novo) => { guardar(novo); if (novo.assinado_em) setAdendoDe(null) }}
              cancelar={() => setAdendoDe(null)}
            />
          )}
        </CartaoAtendimento>
      ),
    })),
    ...dados.triagens.map((t) => ({
      quando: t.criada_em,
      chave: t.id,
      conteudo: (
        <div>
          <p className="evento-cab"><b>Triagem</b> · {dataHora(t.criada_em)} <EtiquetaRisco risco={t.risco} /></p>
          <p>{t.queixa}</p>
          <p className="fraco">{sinaisTexto(t)}</p>
        </div>
      ),
    })),
    ...[...porData].map(([data, lista]) => ({
      quando: data,
      chave: 'exames-' + data,
      conteudo: (
        <div>
          <p className="evento-cab"><b>Exames</b> · {dataBR(data)}</p>
          <ul>{lista.map((e) => <li key={e.id}>{e.nome}: {String(e.valor).replace('.', ',')} {e.unidade}{e.referencia && ` (ref. ${e.referencia})`}</li>)}</ul>
        </div>
      ),
    })),
  ].sort((a, b) => b.quando.localeCompare(a.quando))

  const sexo = { F: 'feminino', M: 'masculino', I: 'não informado' }[p.sexo]
  return (
    <section>
      <button className="btn texto voltar" onClick={voltar}><ArrowLeft aria-hidden className="ic" weight="bold" /> Voltar para a fila</button>
      <h1>{p.nome}</h1>
      <p className="sub">
        {idade(p.nascimento)} anos · nasceu em {dataBR(p.nascimento)} · sexo {sexo}
        {p.cns && ` · CNS ${p.cns}`} · consulta às {hora(item.inicio)}
      </p>

      <div className="pront">
        <div>
          <section className="cartao" aria-labelledby="tri-hoje">
            <h2 id="tri-hoje">Triagem de hoje</h2>
            {triagemHoje ? (
              <>
                <EtiquetaRisco risco={triagemHoje.risco} />
                <p style={{ margin: '10px 0 0' }}>“{triagemHoje.queixa}”</p>
                <div className="sinais">
                  {triagemHoje.pressao_sistolica && <div><span className="fraco">Pressão</span><b>{triagemHoje.pressao_sistolica}/{triagemHoje.pressao_diastolica ?? '?'}</b></div>}
                  {triagemHoje.freq_cardiaca && <div><span className="fraco">Batimentos</span><b>{triagemHoje.freq_cardiaca}</b></div>}
                  {triagemHoje.saturacao && <div><span className="fraco">Saturação</span><b>{triagemHoje.saturacao}%</b></div>}
                  {triagemHoje.temperatura && <div><span className="fraco">Temperatura</span><b>{String(triagemHoje.temperatura).replace('.', ',')}°</b></div>}
                  {triagemHoje.freq_respiratoria && <div><span className="fraco">Respiração</span><b>{triagemHoje.freq_respiratoria}</b></div>}
                </div>
              </>
            ) : <p className="fraco" style={{ margin: 0 }}>Sem triagem registrada hoje.</p>}
          </section>

          <section className="cartao" aria-labelledby="hist">
            <h2 id="hist">Histórico</h2>
            {eventos.length === 0 && <p className="fraco" style={{ margin: 0 }}>Primeiro registro deste paciente.</p>}
            <ol className="linha-tempo">{eventos.map((e) => <li key={e.chave}>{e.conteudo}</li>)}</ol>
          </section>

          {porNome.size > 0 && (
            <section className="secao" aria-labelledby="evol">
              <h2 id="evol">Evolução dos exames</h2>
              {[...porNome].map(([nome, lista]) => (
                <GraficoExame key={nome} nome={nome} unidade={lista[0].unidade} referencia={lista[0].referencia}
                  pontos={lista.map((e) => ({ data: e.data, valor: Number(e.valor) }))} />
              ))}
            </section>
          )}
        </div>

        {jaAssinado ? (
          <p className="cartao">O atendimento de hoje já está assinado. Para corrigir, use <b>Adicionar adendo</b> no histórico.</p>
        ) : (
          <FormularioAtendimento
            titulo="Atendimento de hoje"
            inicial={rascunho}
            base={{ paciente_id: p.id, agendamento_id: item.id }}
            aoSalvar={(a) => {
              if (!a.assinado_em) return guardar(a)
              avisar(`Atendimento de ${p.nome.split(' ')[0]} assinado.`)
              voltar()
            }}
          />
        )}
      </div>
    </section>
  )
}

function CartaoAtendimento({ a, medico, cids, adendos, nomes, podeAdendo, abrirAdendo, children }: {
  a: Atendimento
  medico?: string
  cids: Map<string, string>
  adendos: Atendimento[]
  nomes: Map<string, string>
  podeAdendo: boolean
  abrirAdendo: () => void
  children?: React.ReactNode
}) {
  return (
    <div>
      <p className="evento-cab">
        <b>Atendimento</b> · {dataHora(a.criado_em)} · {medico ?? 'médico'}{' '}
        {a.assinado_em ? <span className="pill s-concluido">Assinado {dataHora(a.assinado_em)}</span> : <span className="pill s-aguardando">Rascunho</span>}
      </p>
      <Texto a={a} cids={cids} />
      {adendos.map((ad) => (
        <div key={ad.id} className="adendo">
          <p className="evento-cab"><b>Adendo</b> · {dataHora(ad.criado_em)} · {nomes.get(ad.medico_id) ?? 'médico'}{' '}
            {ad.assinado_em ? <span className="pill s-concluido">Assinado {dataHora(ad.assinado_em)}</span> : <span className="pill s-aguardando">Rascunho</span>}
          </p>
          <Texto a={ad} cids={cids} />
        </div>
      ))}
      {podeAdendo && !children && <button className="btn texto pequeno" onClick={abrirAdendo}><Plus aria-hidden className="ic" weight="bold" /> Adicionar adendo</button>}
      {children}
    </div>
  )
}

function Texto({ a, cids }: { a: Atendimento; cids: Map<string, string> }) {
  return (
    <dl className="texto-clinico">
      {a.anamnese && <><dt>Anamnese</dt><dd>{a.anamnese}</dd></>}
      {a.exame_fisico && <><dt>Exame físico</dt><dd>{a.exame_fisico}</dd></>}
      {a.conduta && <><dt>Conduta</dt><dd>{a.conduta}</dd></>}
      {a.cids.length > 0 && <><dt>CID-10</dt><dd>{a.cids.map((c) => `${c} ${cids.get(c) ?? ''}`).join('; ')}</dd></>}
    </dl>
  )
}

type Cid = { codigo: string; descricao: string }

function FormularioAtendimento({ titulo, inicial, base, aoSalvar, cancelar }: {
  titulo: string
  inicial?: Atendimento
  base: { paciente_id: string; agendamento_id?: string; adendo_de?: string }
  aoSalvar: (a: Atendimento) => void
  cancelar?: () => void
}) {
  const [id, setId] = useState(inicial?.id)
  const [anamnese, setAnamnese] = useState(inicial?.anamnese ?? '')
  const [exameFisico, setExameFisico] = useState(inicial?.exame_fisico ?? '')
  const [conduta, setConduta] = useState(inicial?.conduta ?? '')
  const [escolhidos, setEscolhidos] = useState<Cid[]>([])
  const [termo, setTermo] = useState('')
  const busca = useRef<HTMLInputElement>(null)
  const [resultados, setResultados] = useState<Cid[]>([])
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!inicial?.cids.length) return
    supabase.from('cid10').select('codigo, descricao').in('codigo', inicial.cids).then(({ data }) => setEscolhidos(data ?? []))
  }, [])

  useEffect(() => {
    if (termo.trim().length < 2) return setResultados([])
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('buscar_cid', { termo })
      setResultados((data as Cid[]) ?? [])
    }, 250)
    return () => clearTimeout(t)
  }, [termo])

  async function salvar(assinar: boolean) {
    if (assinar && !(await confirmar({ titulo: 'Assinar o atendimento?', texto: 'Depois de assinado, o texto não pode mais ser mudado. Correções viram um adendo.', sim: 'Sim, assinar' }))) return
    const campos = {
      anamnese: anamnese.trim(),
      exame_fisico: exameFisico.trim(),
      conduta: conduta.trim(),
      cids: escolhidos.map((c) => c.codigo),
      ...(assinar ? { assinado_em: new Date().toISOString() } : {}), // o banco troca pela hora do servidor
    }
    setSalvando(true)
    const { data, error } = id
      ? await supabase.from('atendimentos').update(campos).eq('id', id).select().single()
      : await supabase.from('atendimentos').insert({ ...base, ...campos }).select().single()
    setSalvando(false)
    if (error) return setErro(mensagemDeErro(error))
    setErro('')
    setId(data.id)
    setAviso(assinar ? '' : `Rascunho salvo às ${hora(new Date())}.`)
    aoSalvar(data as Atendimento)
  }

  const tituloId = `form-${base.adendo_de ?? 'hoje'}`
  return (
    <form className="cartao form" onSubmit={(e) => e.preventDefault()} aria-labelledby={tituloId}>
      <h2 id={tituloId}>{titulo}</h2>
      <label className="campo">O que o paciente conta<small>Anamnese</small>
        <textarea value={anamnese} onChange={(e) => setAnamnese(e.target.value)} />
      </label>
      <label className="campo">Exame físico
        <textarea style={{ minHeight: 90 }} value={exameFisico} onChange={(e) => setExameFisico(e.target.value)} />
      </label>
      <label className="campo">Conduta<small>Remédios, exames pedidos e retorno.</small>
        <textarea style={{ minHeight: 90 }} value={conduta} onChange={(e) => setConduta(e.target.value)} />
      </label>

      <div>
        <label className="campo">Diagnóstico (CID-10)<small>Digite o nome da doença ou o código.</small>
          <span className="busca">
            <MagnifyingGlass aria-hidden />
            <input ref={busca} type="search" value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Ex.: diabetes ou E11" autoComplete="off" />
          </span>
        </label>
        {resultados.length > 0 && (
          <ul className="sugestoes" aria-label="Códigos encontrados">
            {resultados.filter((c) => !escolhidos.some((x) => x.codigo === c.codigo)).slice(0, 6).map((c) => (
              <li key={c.codigo}>
                <button type="button" onClick={() => { setEscolhidos([...escolhidos, c]); setTermo(''); busca.current?.focus() }}><b>{c.codigo}</b>{c.descricao}</button>
              </li>
            ))}
          </ul>
        )}
        {escolhidos.length > 0 && (
          <ul className="chips" aria-label="Diagnósticos escolhidos">
            {escolhidos.map((c) => (
              <li key={c.codigo} className="chip">
                {c.codigo} · {c.descricao}
                <button type="button" aria-label={`Tirar ${c.codigo}`} onClick={() => { setEscolhidos(escolhidos.filter((x) => x.codigo !== c.codigo)); busca.current?.focus() }}>
                  <X aria-hidden weight="bold" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {erro && <p role="alert" className="erro">{erro}</p>}
      {aviso && <p role="status" className="fraco" style={{ margin: 0 }}>{aviso}</p>}
      <div className="acoes" style={{ marginTop: 0 }}>
        <button type="button" className="btn" disabled={salvando} onClick={() => salvar(true)}><Signature aria-hidden className="ic" weight="bold" /> Assinar</button>
        <button type="button" className="btn sec" disabled={salvando} onClick={() => salvar(false)}>Salvar rascunho</button>
        {cancelar && <button type="button" className="btn texto" onClick={cancelar}>Cancelar</button>}
      </div>
    </form>
  )
}
