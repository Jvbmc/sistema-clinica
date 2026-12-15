import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../supabase'
import { hojeLocal, hora, limitesDoDia } from '../agenda'
import { mensagemDeErro } from '../dados'
import { NOME_RISCO, idade, sugerirRisco, type Risco, type Sinais } from '../triagem'

type Item = {
  id: string
  inicio: string
  status: 'chegou' | 'em_triagem'
  chegada_em: string
  pacientes: { nome: string; nascimento: string }
  perfis: { nome: string }
}

export function Triagem() {
  const [fila, setFila] = useState<Item[] | null>(null)
  const [atual, setAtual] = useState<Item | null>(null)
  const [erro, setErro] = useState('')

  async function carregar() {
    const [de, ate] = limitesDoDia(hojeLocal())
    const { data, error } = await supabase
      .from('agendamentos')
      .select('id, inicio, status, chegada_em, pacientes(nome, nascimento), perfis(nome)')
      .in('status', ['chegou', 'em_triagem'])
      .gte('inicio', de)
      .lt('inicio', ate)
      .order('chegada_em')
    if (error) return setErro('Não foi possível carregar a fila.')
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
      if (error) return setErro(mensagemDeErro(error, 'Não foi possível iniciar a triagem.'))
    }
    setErro('')
    setAtual(item)
  }

  if (atual) return <FormularioTriagem item={atual} fechar={() => setAtual(null)} />

  const espera = (desde: string) => {
    const min = Math.max(0, Math.round((Date.now() - new Date(desde).getTime()) / 60_000))
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`
  }
  return (
    <>
      <div className="linha topo">
        <h1>Triagem</h1>
        <button className="secundario" onClick={carregar}>Atualizar fila</button>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <table>
        <thead>
          <tr><th>Paciente</th><th>Idade</th><th>Chegou</th><th>Espera</th><th>Consulta</th><th><span className="sr">Ações</span></th></tr>
        </thead>
        <tbody>
          {fila?.map((i) => (
            <tr key={i.id}>
              <td>{i.pacientes.nome}</td>
              <td>{idade(i.pacientes.nascimento)} anos</td>
              <td>{hora(i.chegada_em)}</td>
              <td>{espera(i.chegada_em)}</td>
              <td>{hora(i.inicio)} · {i.perfis.nome}</td>
              <td className="acoes">
                <button onClick={() => triar(i)}>{i.status === 'em_triagem' ? 'Continuar triagem' : 'Triar'}</button>
              </td>
            </tr>
          ))}
          {!fila && <tr><td colSpan={6}>Carregando…</td></tr>}
          {fila?.length === 0 && <tr><td colSpan={6}>Ninguém aguardando triagem.</td></tr>}
        </tbody>
      </table>
    </>
  )
}

const CAMPOS: { nome: keyof Sinais | 'peso' | 'altura'; rotulo: string; min: number; max: number; passo: number }[] = [
  { nome: 'pressao_sistolica', rotulo: 'Pressão sistólica (mmHg)', min: 40, max: 300, passo: 1 },
  { nome: 'pressao_diastolica', rotulo: 'Pressão diastólica (mmHg)', min: 20, max: 200, passo: 1 },
  { nome: 'freq_cardiaca', rotulo: 'Frequência cardíaca (bpm)', min: 20, max: 250, passo: 1 },
  { nome: 'freq_respiratoria', rotulo: 'Frequência respiratória (irpm)', min: 4, max: 80, passo: 1 },
  { nome: 'temperatura', rotulo: 'Temperatura (°C)', min: 30, max: 45, passo: 0.1 },
  { nome: 'saturacao', rotulo: 'Saturação (%)', min: 50, max: 100, passo: 1 },
  { nome: 'peso', rotulo: 'Peso (kg)', min: 0.5, max: 400, passo: 0.1 },
  { nome: 'altura', rotulo: 'Altura (m)', min: 0.3, max: 2.5, passo: 0.01 },
]

function FormularioTriagem({ item, fechar }: { item: Item; fechar: () => void }) {
  const [valores, setValores] = useState<Record<string, string>>({})
  const [queixa, setQueixa] = useState('')
  const [escolhido, setEscolhido] = useState<Risco | null>(null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  const numero = (campo: string) => (valores[campo] ? Number(valores[campo].replace(',', '.')) : null)
  const sinais = Object.fromEntries(CAMPOS.map((c) => [c.nome, numero(c.nome)]))
  const sugestao = sugerirRisco(sinais)
  const risco = escolhido ?? sugestao.risco

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const { error } = await supabase
      .from('triagens')
      .insert({ agendamento_id: item.id, ...sinais, queixa: queixa.trim(), risco })
    setSalvando(false)
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível registrar a triagem.'))
    fechar()
  }

  return (
    <>
      <h1>Triagem de {item.pacientes.nome}</h1>
      <p>{idade(item.pacientes.nascimento)} anos · chegou às {hora(item.chegada_em)} · consulta {hora(item.inicio)} com {item.perfis.nome}</p>
      <form className="triagem" onSubmit={salvar}>
        <label className="largo">
          Queixa principal
          <textarea required rows={2} value={queixa} onChange={(e) => setQueixa(e.target.value)} />
        </label>
        {CAMPOS.map((c) => (
          <label key={c.nome}>
            {c.rotulo}
            <input
              type="number" inputMode="decimal" min={c.min} max={c.max} step={c.passo}
              value={valores[c.nome] ?? ''}
              onChange={(e) => setValores({ ...valores, [c.nome]: e.target.value })}
            />
          </label>
        ))}

        <section className={`largo cartao risco-${sugestao.risco}`} aria-live="polite">
          <strong>Risco sugerido: {NOME_RISCO[sugestao.risco]}</strong>
          <ul>{sugestao.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
          <small>Sugestão para estudo, não um dispositivo médico. A decisão é sua.</small>
        </section>

        <fieldset className="largo">
          <legend>Classificação final</legend>
          <div className="riscos">
            {(Object.keys(NOME_RISCO) as Risco[]).map((r) => (
              <label key={r} className={`opcao-risco risco-${r}${risco === r ? ' escolhido' : ''}`}>
                <input type="radio" name="risco" checked={risco === r} onChange={() => setEscolhido(r)} />
                {NOME_RISCO[r]}
              </label>
            ))}
          </div>
          {escolhido && escolhido !== sugestao.risco && (
            <p className="aviso">Você mudou a sugestão ({NOME_RISCO[sugestao.risco]}).</p>
          )}
        </fieldset>

        {erro && <p role="alert" className="erro largo">{erro}</p>}
        <div className="linha largo">
          <button type="submit" disabled={salvando}>Registrar e enviar para o médico</button>
          <button type="button" className="secundario" onClick={fechar}>Voltar para a fila</button>
        </div>
      </form>
    </>
  )
}
