import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { NOME_STATUS, hora, type Status } from '../agenda'
import { mensagemDeErro } from '../dados'
import { GraficoExame } from '../GraficoExame'

// O paciente só lê o que é dele: quem filtra é a RLS no banco, não estas consultas.

const dataLonga = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
const dataCurta = (iso: string) => new Date(iso.length === 10 ? iso + 'T00:00' : iso).toLocaleDateString('pt-BR')

type Consulta = { id: string; inicio: string; status: Status; perfis: { nome: string } }

export function MinhasConsultas() {
  const [consultas, setConsultas] = useState<Consulta[] | null>(null)
  const [erro, setErro] = useState('')

  async function carregar() {
    const { data, error } = await supabase
      .from('agendamentos')
      .select('id, inicio, status, perfis(nome)')
      .order('inicio', { ascending: false })
    if (error) return setErro('Não foi possível carregar suas consultas.')
    setConsultas(data as unknown as Consulta[])
  }

  useEffect(() => {
    carregar()
  }, [])

  async function cancelar(c: Consulta) {
    if (!confirm(`Cancelar a consulta de ${dataLonga(c.inicio)}, às ${hora(c.inicio)}?`)) return
    const { error } = await supabase.rpc('cancelar_consulta', { p_agendamento: c.id })
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível cancelar. Ligue para a clínica.'))
    setErro('')
    carregar()
  }

  const agora = new Date().toISOString()
  const proximas = (consultas ?? []).filter((c) => c.inicio > agora && c.status !== 'cancelado').reverse()
  const anteriores = (consultas ?? []).filter((c) => !proximas.includes(c))

  return (
    <>
      <h1>Minhas consultas</h1>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!consultas && <p>Carregando…</p>}

      <section aria-labelledby="proximas">
        <h2 id="proximas">Próximas</h2>
        {consultas && proximas.length === 0 && <p className="vazio">Nenhuma consulta marcada. Para agendar, ligue para a clínica.</p>}
        <ul className="cartoes">
          {proximas.map((c) => (
            <li key={c.id} className="cartao">
              <p><strong>{dataLonga(c.inicio)}</strong>, às {hora(c.inicio)}</p>
              <p>{c.perfis.nome}</p>
              {c.status === 'agendado' && (
                <button className="secundario" onClick={() => cancelar(c)}>Cancelar consulta</button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {anteriores.length > 0 && (
        <section aria-labelledby="anteriores">
          <h2 id="anteriores">Anteriores e canceladas</h2>
          <table>
            <thead><tr><th>Data</th><th>Profissional</th><th>Situação</th></tr></thead>
            <tbody>
              {anteriores.map((c) => (
                <tr key={c.id}>
                  <td>{dataCurta(c.inicio)} {hora(c.inicio)}</td>
                  <td>{c.perfis.nome}</td>
                  <td><span className={`status status-${c.status}`}>{NOME_STATUS[c.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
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
    <>
      <h1>Meus exames</h1>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!exames && !erro && <p>Carregando…</p>}
      {exames?.length === 0 && <p className="vazio">Nenhum exame registrado ainda.</p>}
      <div className="graficos">
        {[...porNome].map(([nome, lista]) => (
          <GraficoExame key={nome} nome={nome} unidade={lista[0].unidade} referencia={lista[0].referencia}
            pontos={lista.map((e) => ({ data: e.data, valor: Number(e.valor) }))} />
        ))}
      </div>
    </>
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
    <>
      <h1>Meus atendimentos</h1>
      <p className="aviso">Resumo dos atendimentos já assinados pelo médico. Dúvidas sobre o tratamento, fale com a clínica.</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!lista && !erro && <p>Carregando…</p>}
      {lista?.length === 0 && <p className="vazio">Nenhum atendimento assinado ainda.</p>}
      <ul className="cartoes">
        {principais.map((a) => (
          <li key={a.id} className="cartao">
            <p><strong>{dataLonga(a.assinado_em)}</strong> · {a.perfis.nome}</p>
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
    </>
  )
}
