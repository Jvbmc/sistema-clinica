import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { cpfValido, formatarCpf, soDigitos } from '../cpf'
import { cnsValido } from '../cns'
import { buscarPacientes, mensagemDeErro, type Paciente } from '../dados'

export function Pacientes() {
  const [termo, setTermo] = useState('')
  const [lista, setLista] = useState<Paciente[] | null>(null)
  const [editando, setEditando] = useState<Paciente | 'novo' | null>(null)
  const [erro, setErro] = useState('')

  async function buscar(t = termo) {
    try {
      setLista(await buscarPacientes(t))
      setErro('')
    } catch {
      setErro('Não foi possível buscar os pacientes.')
    }
  }

  useEffect(() => {
    buscar('')
  }, [])

  function aoBuscar(e: FormEvent) {
    e.preventDefault()
    buscar()
  }

  return (
    <>
      <h1>Pacientes</h1>

      <form className="linha" role="search" onSubmit={aoBuscar}>
        <label>
          Buscar por nome ou CPF
          <input value={termo} onChange={(e) => setTermo(e.target.value)} />
        </label>
        <button type="submit">Buscar</button>
        <button type="button" className="secundario" onClick={() => setEditando('novo')}>
          Cadastrar paciente
        </button>
      </form>
      {erro && <p role="alert" className="erro">{erro}</p>}

      {editando && (
        <FormularioPaciente
          key={editando === 'novo' ? 'novo' : editando.id}
          paciente={editando === 'novo' ? undefined : editando}
          fechar={() => setEditando(null)}
          aoSalvar={(p) => {
            setEditando(null)
            setTermo(p.nome)
            buscar(p.nome)
          }}
        />
      )}

      <table>
        <thead>
          <tr><th>Nome</th><th>CPF</th><th>Nascimento</th><th>Telefone</th><th><span className="sr">Ações</span></th></tr>
        </thead>
        <tbody>
          {lista?.map((p) => (
            <tr key={p.id}>
              <td>{p.nome}</td>
              <td>{formatarCpf(p.cpf)}</td>
              <td>{new Date(p.nascimento + 'T00:00').toLocaleDateString('pt-BR')}</td>
              <td>{p.telefone}</td>
              <td className="acoes">
                <button className="secundario" onClick={() => setEditando(p)}>Editar</button>
                <Link className="botao" to={`/agendar?paciente=${p.id}`}>Agendar</Link>
              </td>
            </tr>
          ))}
          {!lista && <tr><td colSpan={5}>Carregando…</td></tr>}
          {lista?.length === 0 && <tr><td colSpan={5}>Nenhum paciente encontrado.</td></tr>}
        </tbody>
      </table>
    </>
  )
}

function FormularioPaciente({ paciente, fechar, aoSalvar }: {
  paciente?: Paciente
  fechar: () => void
  aoSalvar: (p: Paciente) => void
}) {
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (!cpfValido(f.cpf)) return setErro('CPF inválido. Confira os números.')
    if (f.cns && !cnsValido(f.cns)) return setErro('CNS inválido. Confira os 15 números do cartão do SUS.')

    const dados = {
      nome: f.nome.trim(),
      cpf: soDigitos(f.cpf),
      cns: f.cns ? soDigitos(f.cns) : null,
      nascimento: f.nascimento,
      sexo: f.sexo,
      telefone: f.telefone.trim() || null,
      email: f.email.trim() || null,
    }
    setSalvando(true)
    const { data, error } = paciente
      ? await supabase.from('pacientes').update(dados).eq('id', paciente.id).select().single()
      : await supabase.from('pacientes').insert(dados).select().single()
    setSalvando(false)
    if (error) return setErro(mensagemDeErro(error))
    aoSalvar(data)
  }

  const hoje = new Date().toISOString().slice(0, 10)
  return (
    <form className="cartao grade" onSubmit={salvar} aria-labelledby="titulo-form">
      <h2 id="titulo-form">{paciente ? `Editar ${paciente.nome}` : 'Novo paciente'}</h2>
      <label>
        Nome completo
        <input name="nome" required defaultValue={paciente?.nome} />
      </label>
      <label>
        CPF
        <input name="cpf" inputMode="numeric" required defaultValue={paciente && formatarCpf(paciente.cpf)} />
      </label>
      <label>
        CNS (cartão do SUS, opcional)
        <input name="cns" inputMode="numeric" defaultValue={paciente?.cns ?? ''} />
      </label>
      <label>
        Data de nascimento
        <input name="nascimento" type="date" max={hoje} required defaultValue={paciente?.nascimento} />
      </label>
      <label>
        Sexo
        <select name="sexo" required defaultValue={paciente?.sexo ?? ''}>
          <option value="" disabled>Selecione</option>
          <option value="F">Feminino</option>
          <option value="M">Masculino</option>
          <option value="I">Outro / não informado</option>
        </select>
      </label>
      <label>
        Telefone
        <input name="telefone" type="tel" defaultValue={paciente?.telefone ?? ''} />
      </label>
      <label>
        E-mail
        <input name="email" type="email" defaultValue={paciente?.email ?? ''} />
      </label>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <div className="linha">
        <button type="submit" disabled={salvando}>Salvar</button>
        <button type="button" className="secundario" onClick={fechar}>Cancelar</button>
      </div>
    </form>
  )
}
