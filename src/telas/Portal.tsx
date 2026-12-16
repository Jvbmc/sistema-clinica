import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { hora, type Status } from '../agenda'
import { CalendarBlank } from '@phosphor-icons/react'
import { EtiquetaStatus } from './Agenda'
import { avisar } from '../aviso'
import { confirmar } from '../confirmar'
import { chamar, usePerfil } from '../perfil'
import { sair, useEntrada } from '../movimento'
import { mensagemDeErro } from '../dados'
import { GraficoExame } from '../GraficoExame'

// O paciente só lê o que é dele: quem filtra são as regras do banco (imitadas na simulação), não estas consultas.

const dataLonga = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase())
const dataCurta = (iso: string) => new Date(iso.length === 10 ? iso + 'T00:00' : iso).toLocaleDateString('pt-BR')

type Consulta = { id: string; inicio: string; status: Status; perfis: { nome: string } }

export function MinhasConsultas() {
  const [consultas, setConsultas] = useState<Consulta[] | null>(null)
  const [erro, setErro] = useState('')
  const perfil = usePerfil()

  async function carregar() {
    const { data, error } = await supabase
      .from('agendamentos')
      .select('id, inicio, status, perfis(nome)')
      .order('inicio', { ascending: false })
    if (error) { setErro('Não foi possível carregar suas consultas.'); return false }
    setConsultas(data as unknown as Consulta[])
    return true
  }

  useEffect(() => {
    carregar()
  }, [])

  async function cancelar(c: Consulta) {
    if (!(await confirmar({ titulo: 'Cancelar esta consulta?', texto: `${dataLonga(c.inicio)}, às ${hora(c.inicio)}. O horário fica livre para outra pessoa.`, sim: 'Sim, cancelar', perigo: true }))) return
    const { error } = await supabase.rpc('cancelar_consulta', { p_agendamento: c.id })
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível cancelar. Ligue para a clínica.'))
    setErro('')
    if (c.id === primeira?.id) await sair(cartao.current)
    avisar('Consulta cancelada. Para marcar outra, ligue para a clínica.')
    // sem a lista nova, o cartão não troca: desfaz a saída para ele não ficar invisível
    if (!(await carregar())) cartao.current?.getAnimations().forEach((a) => a.cancel())
  }

  const agora = new Date().toISOString()
  const proximas = (consultas ?? []).filter((c) => c.inicio > agora && c.status !== 'cancelado').reverse()
  const anteriores = (consultas ?? []).filter((c) => !proximas.includes(c))
  const [primeira, ...outras] = proximas
  const cartao = useEntrada<HTMLDivElement>(primeira?.id ?? 'nenhuma')

  return (
    <section>
      <h1>Olá, {chamar(perfil.nome)}</h1>
      <p className="sub">Aqui ficam suas consultas, seus exames e o que o médico registrou.</p>
      {erro && <p role="alert" className="erro">{erro}</p>}

      {consultas && (
        <div className="cartao destaque">
          <div ref={cartao}>
            <span className="quando"><CalendarBlank aria-hidden className="ic" /> Sua próxima consulta</span>
            {primeira ? (
              <>
                <div className="nome">{dataLonga(primeira.inicio)}</div>
                <div style={{ fontSize: 22 }}>às <b>{hora(primeira.inicio)}</b>, com {primeira.perfis.nome}</div>
                {primeira.status === 'agendado' && (
                  <div className="acoes"><button className="btn sec" onClick={() => cancelar(primeira)}>Cancelar consulta</button></div>
                )}
              </>
            ) : (
              <>
                <p className="nome">Nenhuma consulta marcada</p>
                <p className="fraco" style={{ margin: 0 }}>Para marcar, ligue para a recepção da clínica.</p>
              </>
            )}
          </div>
        </div>
      )}
      {!consultas && !erro && <p className="fraco">Carregando…</p>}

      {outras.length > 0 && (
        <section aria-labelledby="outras" className="secao">
          <h2 id="outras">Depois dessa</h2>
          <ul className="lista">
            {outras.map((c) => (
              <li key={c.id}>
                <span>{dataLonga(c.inicio)}, às {hora(c.inicio)}<br /><span className="fraco">{c.perfis.nome}</span></span>
                {c.status === 'agendado' && <button className="btn texto pequeno" onClick={() => cancelar(c)}>Cancelar</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {anteriores.length > 0 && (
        <section aria-labelledby="anteriores" className="secao">
          <h2 id="anteriores">Anteriores e canceladas</h2>
          <ul className="lista entrada">
            {anteriores.map((c) => (
              <li key={c.id}>
                <span>{dataCurta(c.inicio)}, às {hora(c.inicio)}<br /><span className="fraco">{c.perfis.nome}</span></span>
                <EtiquetaStatus status={c.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  )
}

type Exame = { id: string; nome: string; valor: number; unidade: string; referencia: string | null; data: string }

export function MeusExames() {
  const [exames, setExames] = useState<Exame[] | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    supabase.from('exames').select('id, nome, valor, unidade, referencia, data').order('data').then(({ data, error }) => {
      if (error) return setErro('Não foi possível carregar seus exames.')
      setExames(data)
    })
  }, [])

  const porNome = new Map<string, Exame[]>()
  for (const e of exames ?? []) porNome.set(e.nome, [...(porNome.get(e.nome) ?? []), e])

  return (
    <section>
      <h1>Meus exames</h1>
      <p className="sub">Cada gráfico mostra como um resultado mudou com o tempo. Passe o dedo ou o mouse sobre um ponto para ver o valor.</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!exames && !erro && <p className="fraco">Carregando…</p>}
      {exames?.length === 0 && <p className="fraco">Nenhum exame registrado ainda.</p>}
      <div className="graficos">
        {[...porNome].map(([nome, lista]) => (
          <GraficoExame key={nome} nome={nome} unidade={lista[0].unidade} referencia={lista[0].referencia}
            pontos={lista.map((e) => ({ data: e.data, valor: Number(e.valor) }))} />
        ))}
      </div>
    </section>
  )
}

type Atendimento = {
  id: string
  conduta: string
  cids: string[]
  adendo_de: string | null
  assinado_em: string
  perfis: { nome: string }
}

export function MeusAtendimentos() {
  const [lista, setLista] = useState<Atendimento[] | null>(null)
  const [cids, setCids] = useState<Map<string, string>>(new Map())
  const [erro, setErro] = useState('')

  useEffect(() => {
    supabase
      .from('atendimentos')
      .select('id, conduta, cids, adendo_de, assinado_em, perfis(nome)')
      .order('assinado_em', { ascending: false })
      .then(async ({ data, error }) => {
        if (error) return setErro('Não foi possível carregar seus atendimentos.')
        const l = data as unknown as Atendimento[]
        setLista(l)
        const codigos = [...new Set(l.flatMap((a) => a.cids))]
        if (!codigos.length) return
        const { data: c } = await supabase.from('cid10').select('codigo, descricao').in('codigo', codigos)
        setCids(new Map((c ?? []).map((x) => [x.codigo, x.descricao])))
      })
  }, [])

  const principais = (lista ?? []).filter((a) => !a.adendo_de)
  const adendos = (id: string) => (lista ?? []).filter((a) => a.adendo_de === id).reverse()

  return (
    <section>
      <h1>Meus atendimentos</h1>
      <p className="sub">O que o médico registrou em cada consulta. Dúvidas sobre o tratamento, fale com a clínica.</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!lista && !erro && <p className="fraco">Carregando…</p>}
      {lista?.length === 0 && <p className="fraco">Nenhum atendimento assinado ainda.</p>}
      <ul className="pilha entrada">
        {principais.map((a) => (
          <li key={a.id} className="cartao">
            <h2 style={{ marginBottom: 2 }}>{dataLonga(a.assinado_em)}</h2>
            <p className="fraco" style={{ margin: 0 }}>{a.perfis.nome}</p>
            <dl className="texto-clinico">
              {a.cids.length > 0 && (<><dt>Diagnóstico</dt><dd>{a.cids.map((c) => cids.get(c) ?? c).join('; ')}</dd></>)}
              {a.conduta && (<><dt>Orientações</dt><dd>{a.conduta}</dd></>)}
              {adendos(a.id).map((ad) => (
                <div key={ad.id}>
                  <dt>Complemento de {dataCurta(ad.assinado_em)}</dt>
                  <dd>{ad.conduta}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  )
}
