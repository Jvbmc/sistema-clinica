import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { NOME_STATUS, hojeLocal, hora, limitesDoDia, type Status } from '../agenda'
import { listarMedicos, mensagemDeErro, type Medico } from '../dados'

type Item = { id: string; inicio: string; status: Status; profissional_id: string; pacientes: { nome: string } }

export function Agenda() {
  const [params, setParams] = useSearchParams()
  const dia = params.get('dia') ?? hojeLocal()
  const [medicos, setMedicos] = useState<Medico[]>([])
  const [itens, setItens] = useState<Item[]>([])
  const [erro, setErro] = useState('')

  async function carregar() {
    const [de, ate] = limitesDoDia(dia)
    const { data, error } = await supabase
      .from('agendamentos')
      .select('id, inicio, status, profissional_id, pacientes(nome)')
      .gte('inicio', de)
      .lt('inicio', ate)
      .order('inicio')
    if (error) return setErro('Não foi possível carregar a agenda.')
    setItens(data as unknown as Item[])
  }

  useEffect(() => {
    listarMedicos().then(setMedicos, () => setErro('Não foi possível carregar os profissionais.'))
  }, [])
  useEffect(() => {
    carregar()
  }, [dia])

  async function mudar(item: Item, status: Status) {
    if (status === 'cancelado' && !confirm(`Cancelar a consulta de ${item.pacientes.nome} às ${hora(item.inicio)}?`)) return
    const extra = status === 'chegou' ? { chegada_em: new Date().toISOString() } : {}
    const { error } = await supabase.from('agendamentos').update({ status, ...extra }).eq('id', item.id)
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível mudar o status.'))
    setErro('')
    carregar()
  }

  const ehHoje = dia === hojeLocal()
  return (
    <>
      <div className="linha topo">
        <h1>Agenda</h1>
        <label>
          Dia
          <input type="date" value={dia} onChange={(e) => e.target.value && setParams({ dia: e.target.value })} />
        </label>
        <Link className="botao" to={`/agendar?dia=${dia}`}>Novo agendamento</Link>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}

      {medicos.map((m) => {
        const doMedico = itens.filter((i) => i.profissional_id === m.id)
        return (
          <section key={m.id} aria-labelledby={`med-${m.id}`}>
            <h2 id={`med-${m.id}`}>{m.nome}</h2>
            {doMedico.length === 0 ? (
              <p className="vazio">Nenhuma consulta neste dia.</p>
            ) : (
              <table>
                <thead>
                  <tr><th>Hora</th><th>Paciente</th><th>Status</th><th><span className="sr">Ações</span></th></tr>
                </thead>
                <tbody>
                  {doMedico.map((i) => (
                    <tr key={i.id} className={i.status === 'cancelado' || i.status === 'faltou' ? 'apagado' : ''}>
                      <td>{hora(i.inicio)}</td>
                      <td>{i.pacientes.nome}</td>
                      <td><span className={`status status-${i.status}`}>{NOME_STATUS[i.status]}</span></td>
                      <td className="acoes">
                        {i.status === 'agendado' && (
                          <>
                            {ehHoje && <button onClick={() => mudar(i, 'chegou')}>Chegou</button>}
                            {ehHoje && <button className="secundario" onClick={() => mudar(i, 'faltou')}>Faltou</button>}
                            <button className="secundario" onClick={() => mudar(i, 'cancelado')}>Cancelar</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )
      })}
    </>
  )
}
