import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, MagnifyingGlass, PencilSimple, Plus } from '@phosphor-icons/react'
import { supabase } from '../supabase'
import { cpfValido, formatarCpf, soDigitos } from '../cpf'
import { cnsValido } from '../cns'
import { buscarPacientes, mensagemDeErro, type Paciente } from '../dados'
import { avisar } from '../aviso'
import { useEntrada, useFlip } from '../movimento'
import { idade } from '../triagem'


export function Pacientes() {
  const [termo, setTermo] = useState('')
  const [lista, setLista] = useState<Paciente[] | null>(null)
  const [editando, setEditando] = useState<Paciente | 'novo' | null>(null)
  const [erro, setErro] = useState('')
  const [salvo, setSalvo] = useState<string | null>(null)
  const [recarga, setRecarga] = useState(0) // busca de novo mesmo se o termo não mudou
  const pedido = useRef(0)
  const linhas = useFlip<HTMLUListElement>([lista], salvo)
  const form = useEntrada<HTMLDivElement>(editando === 'novo' ? 'novo' : editando?.id ?? null)

  // busca enquanto digita; só a resposta mais nova vale
  useEffect(() => {
    const meu = ++pedido.current
    const t = setTimeout(async () => {
      try {
        const achados = await buscarPacientes(termo)
        if (meu === pedido.current) { setLista(achados); setErro('') }
      } catch {
        setErro('Não foi possível buscar os pacientes.')
      }
    }, termo ? 200 : 0)
    return () => clearTimeout(t)
  }, [termo, recarga])

  return (
    <section>
      <h1>Pacientes</h1>
      <p className="sub">Procure pelo nome ou pelo CPF.</p>
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="busca">
          <span className="sr">Buscar paciente por nome ou CPF</span>
          <MagnifyingGlass aria-hidden />
          <input type="search" value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Ex.: Maria ou 123.456" autoComplete="off" autoFocus />
        </label>
      </form>
      <p className="fraco" aria-live="polite" style={{ margin: '14px 4px' }}>
        {lista === null ? 'Carregando…' : termo ? `${lista.length} ${lista.length === 1 ? 'encontrado' : 'encontrados'}` : 'Os primeiros 20, em ordem alfabética.'}
      </p>
      {erro && <p role="alert" className="erro">{erro}</p>}

      <div ref={form}>
        {editando ? (
          <FormularioPaciente
            key={editando === 'novo' ? 'novo' : editando.id}
            paciente={editando === 'novo' ? undefined : editando}
            fechar={() => setEditando(null)}
            aoSalvar={(p) => {
              avisar(editando === 'novo' ? `${p.nome} cadastrado.` : 'Cadastro atualizado.')
              setEditando(null)
              setSalvo(p.id)
              setTermo(p.nome)
              setRecarga((n) => n + 1)
            }}
          />
        ) : (
          <div className="acoes" style={{ margin: '0 0 18px' }}>
            <button className="btn sec" onClick={() => setEditando('novo')}><Plus aria-hidden className="ic" weight="bold" /> Cadastrar paciente</button>
          </div>
        )}
      </div>

      <ul className="lista entrada" ref={linhas}>
        {lista?.map((p) => (
          <li key={p.id} data-chave={p.id}>
            <span><b>{p.nome}</b><br /><span className="fraco">{idade(p.nascimento)} anos · CPF {formatarCpf(p.cpf)}{p.telefone && ` · ${p.telefone}`}</span></span>
            <span className="lado">
              <button className="btn texto pequeno" onClick={() => setEditando(p)} aria-label={`Editar ${p.nome}`}><PencilSimple aria-hidden className="ic" /> Editar</button>
              <Link className="btn sec pequeno" to={`/agendar?paciente=${p.id}`}><CalendarPlus aria-hidden className="ic" /> Agendar</Link>
            </span>
          </li>
        ))}
        {lista?.length === 0 && <li className="vazio">Ninguém encontrado. Confira o nome ou cadastre o paciente.</li>}
      </ul>
    </section>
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
    <form className="cartao form" onSubmit={salvar} aria-labelledby="titulo-form" style={{ marginBottom: 24 }}>
      <h2 id="titulo-form">{paciente ? `Editar ${paciente.nome}` : 'Novo paciente'}</h2>
      <div className="grade2">
        <label className="campo largo">Nome completo<input name="nome" required defaultValue={paciente?.nome} autoFocus /></label>
        <label className="campo">CPF<input name="cpf" inputMode="numeric" required defaultValue={paciente && formatarCpf(paciente.cpf)} /></label>
        <label className="campo">Data de nascimento<input name="nascimento" type="date" max={hoje} required defaultValue={paciente?.nascimento} /></label>
        <label className="campo">Sexo
          <select name="sexo" required defaultValue={paciente?.sexo ?? ''}>
            <option value="" disabled>Escolha</option>
            <option value="F">Feminino</option>
            <option value="M">Masculino</option>
            <option value="I">Outro / não informado</option>
          </select>
        </label>
        <label className="campo">Telefone<input name="telefone" type="tel" defaultValue={paciente?.telefone ?? ''} /></label>
        <label className="campo">Cartão do SUS (CNS)<small>Opcional</small><input name="cns" inputMode="numeric" defaultValue={paciente?.cns ?? ''} /></label>
        <label className="campo">E-mail<small>Opcional</small><input name="email" type="email" defaultValue={paciente?.email ?? ''} /></label>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <div className="acoes" style={{ marginTop: 0 }}>
        <button className="btn" type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        <button className="btn texto" type="button" onClick={fechar}>Cancelar</button>
      </div>
    </form>
  )
}
