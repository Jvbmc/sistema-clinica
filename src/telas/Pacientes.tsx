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
      <PedidosDeVinculo />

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

type Pedido = { usuario_id: string; criado_em: string; nomeConta: string; paciente: { nome: string; cpf: string } }

function PedidosDeVinculo() {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [erro, setErro] = useState('')

  async function carregar() {
    const { data, error } = await supabase
      .from('pedidos_vinculo')
      .select('usuario_id, criado_em, pacientes(nome, cpf)')
      .order('criado_em')
    if (error) return setErro('Não foi possível carregar os pedidos de acesso.')
    // pedidos_vinculo aponta para auth.users, então o nome da conta vem de perfis numa segunda consulta.
    const ids = data.map((p) => p.usuario_id)
    const { data: perfis } = ids.length ? await supabase.from('perfis').select('id, nome').in('id', ids) : { data: [] }
    const nomes = new Map((perfis ?? []).map((p) => [p.id, p.nome]))
    setPedidos(data.map((p) => ({
      usuario_id: p.usuario_id,
      criado_em: p.criado_em,
      nomeConta: nomes.get(p.usuario_id) ?? '—',
      paciente: p.pacientes as unknown as { nome: string; cpf: string },
    })))
  }

  useEffect(() => {
    carregar()
  }, [])

  async function aprovar(id: string) {
    const { error } = await supabase.rpc('aprovar_vinculo', { p_usuario: id })
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível liberar o acesso.'))
    carregar()
  }

  async function recusar(id: string) {
    if (!confirm('Recusar este pedido? A conta continua sem acesso à ficha.')) return
    const { error } = await supabase.from('pedidos_vinculo').delete().eq('usuario_id', id)
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível recusar o pedido.'))
    carregar()
  }

  if (pedidos.length === 0 && !erro) return null
  return (
    <section className="cartao pendente" aria-labelledby="titulo-pedidos">
      <h2 id="titulo-pedidos">Pedidos de acesso ao portal</h2>
      <p>Estas contas informaram um CPF que já tem ficha. Libere só depois de conferir um documento com foto.</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <ul className="pedidos">
        {pedidos.map((p) => (
          <li key={p.usuario_id}>
            <span>
              Conta <strong>{p.nomeConta}</strong> pede acesso à ficha de <strong>{p.paciente.nome}</strong> (CPF{' '}
              {formatarCpf(p.paciente.cpf)}), em {new Date(p.criado_em).toLocaleDateString('pt-BR')}
            </span>
            <button onClick={() => aprovar(p.usuario_id)}>Documento conferido, liberar</button>
            <button className="secundario" onClick={() => recusar(p.usuario_id)}>Recusar</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
