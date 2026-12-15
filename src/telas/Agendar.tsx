import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { formatarCpf } from '../cpf'
import { hojeLocal, hora, horariosLivres, limitesDoDia, type Status } from '../agenda'
import { buscarPacientes, listarMedicos, mensagemDeErro, pacientePorId, type Medico, type Paciente } from '../dados'

export function Agendar() {
  const [params] = useSearchParams()
  const navegar = useNavigate()
  const [paciente, setPaciente] = useState<Paciente | null>(null)
  const [medicos, setMedicos] = useState<Medico[]>([])
  const [medicoId, setMedicoId] = useState('')
  const [dia, setDia] = useState(params.get('dia') ?? hojeLocal())
  const [livres, setLivres] = useState<{ inicio: Date; fim: Date }[] | null>(null)
  const [escolhido, setEscolhido] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    listarMedicos().then(setMedicos, () => setErro('Não foi possível carregar os profissionais.'))
    const id = params.get('paciente')
    if (id) pacientePorId(id).then(setPaciente)
  }, [])

  async function carregarHorarios() {
    setEscolhido(null)
    setLivres(null)
    if (!medicoId) return
    const [de, ate] = limitesDoDia(dia)
    const { data, error } = await supabase
      .from('agendamentos')
      .select('inicio, fim, status')
      .eq('profissional_id', medicoId)
      .gte('inicio', de)
      .lt('inicio', ate)
    if (error) return setErro('Não foi possível carregar os horários.')
    setLivres(horariosLivres(dia, data as { inicio: string; fim: string; status: Status }[]))
  }

  useEffect(() => {
    carregarHorarios()
  }, [medicoId, dia])

  async function agendar(e: FormEvent) {
    e.preventDefault()
    if (!paciente) return setErro('Escolha o paciente.')
    if (escolhido === null) return setErro('Escolha um horário.')
    const h = livres![escolhido]
    setSalvando(true)
    const { error } = await supabase.from('agendamentos').insert({
      paciente_id: paciente.id,
      profissional_id: medicoId,
      inicio: h.inicio.toISOString(),
      fim: h.fim.toISOString(),
    })
    setSalvando(false)
    if (error) {
      setErro(mensagemDeErro(error))
      return carregarHorarios()
    }
    navegar(`/agenda?dia=${dia}`)
  }

  return (
    <>
      <h1>Novo agendamento</h1>
      <form className="grade" onSubmit={agendar}>
        <fieldset>
          <legend>Paciente</legend>
          {paciente ? (
            <p className="linha">
              <strong>{paciente.nome}</strong> · CPF {formatarCpf(paciente.cpf)}
              <button type="button" className="secundario" onClick={() => setPaciente(null)}>Trocar</button>
            </p>
          ) : (
            <BuscaPaciente escolher={setPaciente} />
          )}
        </fieldset>

        <label>
          Profissional
          <select value={medicoId} onChange={(e) => setMedicoId(e.target.value)} required>
            <option value="" disabled>Selecione</option>
            {medicos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        </label>
        <label>
          Dia
          <input type="date" value={dia} min={hojeLocal()} onChange={(e) => e.target.value && setDia(e.target.value)} required />
        </label>

        {medicoId && (
          <fieldset>
            <legend>Horário livre</legend>
            {!livres ? (
              <p className="vazio">Carregando…</p>
            ) : livres.length === 0 ? (
              <p className="vazio">Nenhum horário livre neste dia.</p>
            ) : (
              <div className="horarios">
                {livres.map((h, i) => (
                  <label key={h.inicio.toISOString()} className={escolhido === i ? 'horario escolhido' : 'horario'}>
                    <input type="radio" name="horario" checked={escolhido === i} onChange={() => setEscolhido(i)} />
                    {hora(h.inicio)}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}

        {erro && <p role="alert" className="erro">{erro}</p>}
        <div className="linha">
          <button type="submit" disabled={salvando}>Agendar</button>
        </div>
      </form>
    </>
  )
}

function BuscaPaciente({ escolher }: { escolher: (p: Paciente) => void }) {
  const [termo, setTermo] = useState('')
  const [lista, setLista] = useState<Paciente[] | null>(null)

  async function buscar() {
    if (termo.trim()) setLista(await buscarPacientes(termo).catch(() => []))
  }

  return (
    <div>
      <div className="linha">
        <label>
          Nome ou CPF
          <input
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), buscar())}
          />
        </label>
        <button type="button" onClick={buscar}>Buscar</button>
      </div>
      {lista && (
        <ul className="resultados">
          {lista.map((p) => (
            <li key={p.id}>
              <button type="button" className="secundario" onClick={() => escolher(p)}>
                {p.nome} · CPF {formatarCpf(p.cpf)}
              </button>
            </li>
          ))}
          {lista.length === 0 && <li>Nenhum paciente encontrado. Cadastre em Pacientes.</li>}
        </ul>
      )}
    </div>
  )
}
