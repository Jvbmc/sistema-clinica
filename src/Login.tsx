import { useState, type FormEvent } from 'react'
import { supabase } from './supabase'
import { MENU, NOME_PAPEL, SENHA_DEMO, emailDemo, type Papel } from './menu'
import { Cadastro } from './Cadastro'

export function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [criando, setCriando] = useState(false)

  async function entrar(email: string, senha: string) {
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    setEnviando(false)
    if (error) setErro('E-mail ou senha incorretos.')
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    entrar(email, senha)
  }

  if (criando) return <Cadastro voltar={() => setCriando(false)} />

  return (
    <main className="login">
      <h1>Clínica</h1>
      <form onSubmit={enviar}>
        <label>
          E-mail
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Senha
          <input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <p role="alert" className="erro">{erro}</p>}
        <button type="submit" disabled={enviando}>Entrar</button>
        <button type="button" className="link" onClick={() => setCriando(true)}>
          Sou paciente e quero criar minha conta
        </button>
      </form>

      <section aria-labelledby="demo">
        <h2 id="demo">Contas de demonstração</h2>
        <div className="demo">
          {(Object.keys(MENU) as Papel[]).map((papel) => (
            <button key={papel} type="button" disabled={enviando} onClick={() => entrar(emailDemo(papel), SENHA_DEMO)}>
              Entrar como {NOME_PAPEL[papel].toLowerCase()}
            </button>
          ))}
        </div>
        <p className="aviso">Dados fictícios. A classificação de risco é uma sugestão para estudo, não um dispositivo médico.</p>
      </section>
    </main>
  )
}
