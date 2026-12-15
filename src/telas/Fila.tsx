import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { hojeLocal, hora, limitesDoDia } from '../agenda'
import { mensagemDeErro } from '../dados'
import { NOME_RISCO, idade, ordenarFila, type Risco } from '../triagem'
import { Prontuario } from './Prontuario'

export type ItemFila = {
  id: string
  inicio: string
  status: 'aguardando' | 'em_atendimento' | 'concluido'
  chegada_em: string
  paciente_id: string
  pacientes: { nome: string; nascimento: string }
  triagem: { risco: Risco; queixa: string } | null
}

export function Fila() {
  const [eu, setEu] = useState<string | null>(null)
  const [fila, setFila] = useState<ItemFila[] | null>(null)
  const [atendidos, setAtendidos] = useState<ItemFila[]>([])
  const [atual, setAtual] = useState<ItemFila | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEu(data.session?.user.id ?? null))
  }, [])

  async function carregar() {
    if (!eu) return
    const [de, ate] = limitesDoDia(hojeLocal())
    const { data, error } = await supabase
      .from('agendamentos')
      .select('id, inicio, status, chegada_em, paciente_id, pacientes(nome, nascimento), triagens(risco, queixa)')
      .eq('profissional_id', eu)
      .in('status', ['aguardando', 'em_atendimento', 'concluido'])
      .gte('inicio', de)
      .lt('inicio', ate)
    if (error) return setErro('Não foi possível carregar a fila.')
    // triagens vem como objeto (relação 1:1) ou lista, conforme a versão do PostgREST
    const itens = data.map(({ triagens, ...resto }) => ({
      ...resto,
      triagem: Array.isArray(triagens) ? (triagens[0] ?? null) : triagens,
    }))
    const todos = itens as unknown as ItemFila[]
    setFila(ordenarFila(todos.filter((i) => i.status !== 'concluido')))
    setAtendidos(todos.filter((i) => i.status === 'concluido').sort((a, b) => a.inicio.localeCompare(b.inicio)))
  }

  useEffect(() => {
    if (atual || !eu) return
    carregar()
    const t = setInterval(carregar, 30_000)
    return () => clearInterval(t)
  }, [atual, eu])

  async function chamar(item: ItemFila) {
    if (item.status === 'aguardando') {
      const { error } = await supabase.from('agendamentos').update({ status: 'em_atendimento' }).eq('id', item.id)
      if (error) return setErro(mensagemDeErro(error, 'Não foi possível chamar o paciente.'))
    }
    setErro('')
    setAtual(item)
  }

  if (atual && eu) return <Prontuario item={atual} eu={eu} voltar={() => setAtual(null)} />

  return (
    <>
      <div className="linha topo">
        <h1>Fila de atendimento</h1>
        <button className="secundario" onClick={carregar}>Atualizar fila</button>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <table>
        <thead>
          <tr><th>Risco</th><th>Paciente</th><th>Queixa</th><th>Chegou</th><th>Consulta</th><th><span className="sr">Ações</span></th></tr>
        </thead>
        <tbody>
          {fila?.map((i) => (
            <tr key={i.id}>
              <td>
                {i.triagem
                  ? <span className={`status risco-${i.triagem.risco}`}>{NOME_RISCO[i.triagem.risco].split(' · ')[0]}</span>
                  : <span className="vazio">Sem triagem</span>}
              </td>
              <td>{i.pacientes.nome}, {idade(i.pacientes.nascimento)} anos</td>
              <td>{i.triagem?.queixa}</td>
              <td>{hora(i.chegada_em)}</td>
              <td>{hora(i.inicio)}</td>
              <td className="acoes">
                <button onClick={() => chamar(i)}>{i.status === 'em_atendimento' ? 'Continuar' : 'Chamar'}</button>
              </td>
            </tr>
          ))}
          {!fila && <tr><td colSpan={6}>Carregando…</td></tr>}
          {fila?.length === 0 && <tr><td colSpan={6}>Ninguém aguardando atendimento.</td></tr>}
        </tbody>
      </table>

      {atendidos.length > 0 && (
        <section aria-labelledby="atendidos">
          <h2 id="atendidos">Atendidos hoje</h2>
          <ul className="resultados">
            {atendidos.map((i) => (
              <li key={i.id} className="linha">
                <span>{hora(i.inicio)} · {i.pacientes.nome}</span>
                <button className="secundario" onClick={() => setAtual(i)}>Abrir prontuário</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
