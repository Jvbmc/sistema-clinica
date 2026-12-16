import { ArrowClockwise } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { hojeLocal, hora, limitesDoDia } from '../agenda'
import { mensagemDeErro } from '../dados'
import { idade, ordenarFila, type Risco } from '../triagem'
import { EtiquetaRisco } from '../Risco'
import { chamar as chamarPor, usePerfil } from '../perfil'
import { saudacao, useFlip } from '../movimento'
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
  const perfil = usePerfil()
  const lista = useFlip<HTMLUListElement>([fila])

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

  const n = fila?.length ?? 0
  return (
    <section>
      <h1>{saudacao()}, {chamarPor(perfil.nome)}</h1>
      <p className="sub" aria-live="polite">
        {fila === null ? 'Carregando…' : n ? `${n} ${n === 1 ? 'paciente aguarda' : 'pacientes aguardam'}. Os mais urgentes vêm primeiro.` : 'Ninguém aguardando agora.'}
      </p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {/* a fila também se atualiza sozinha a cada 30 s */}
      <p style={{ margin: '-12px 0 20px' }}><button className="btn sec pequeno" onClick={carregar}><ArrowClockwise aria-hidden className="ic" /> Atualizar fila</button></p>
      <ul className="fila entrada" ref={lista}>
        {fila?.map((i) => (
          <li key={i.id} data-chave={i.id} className={`r-${i.triagem?.risco ?? 'azul'}`}>
            <span className="faixa" aria-hidden />
            <div>
              <div className="quem-pac">{i.pacientes.nome} <span className="fraco">· {idade(i.pacientes.nascimento)} anos</span></div>
              {i.triagem && <div>{i.triagem.queixa}</div>}
              <div style={{ marginTop: 6 }}>
                {i.triagem ? <EtiquetaRisco risco={i.triagem.risco} /> : <span className="pill s-agendado">Sem triagem</span>}
                <span className="fraco"> · chegou às {hora(i.chegada_em)}</span>
              </div>
            </div>
            <button className="btn" onClick={() => chamar(i)}>{i.status === 'em_atendimento' ? 'Continuar' : 'Chamar'}</button>
          </li>
        ))}
      </ul>

      {atendidos.length > 0 && (
        <section className="secao" aria-labelledby="atendidos">
          <h2 id="atendidos">Atendidos hoje</h2>
          <ul className="lista">
            {atendidos.map((i) => (
              <li key={i.id}>
                <span><span className="hora">{hora(i.inicio)}</span>{i.pacientes.nome}</span>
                <button className="btn texto pequeno" onClick={() => setAtual(i)}>Abrir prontuário</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  )
}
