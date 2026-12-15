import { useState, type FormEvent } from 'react'
import { supabase } from './supabase'
import { cpfValido, soDigitos } from './cpf'

export function Cadastro({ voltar }: { voltar: () => void }) {
  const [equipe, setEquipe] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (!equipe && !cpfValido(f.cpf)) return setErro('CPF inválido. Confira os números.')
    if (f.senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.')

    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.signUp({
      email: f.email,
      password: f.senha,
      options: {
        // Conta da equipe nasce sem papel: o gestor libera o acesso na tela Usuários.
        data: equipe
          ? { nome: f.nome, equipe: true }
          : { nome: f.nome, cpf: soDigitos(f.cpf), nascimento: f.nascimento, sexo: f.sexo, telefone: f.telefone },
      },
    })
    setEnviando(false)
    if (!error) return // a sessão nova leva o App para o portal (ou para o aviso de conta sem papel)
    setErro(
      error.code === 'user_already_exists'
        ? 'Este e-mail já tem conta. Use "Entrar".'
        : error.code === 'weak_password'
          ? 'Senha fraca. Use pelo menos 8 caracteres.'
          : 'Não foi possível criar a conta. Confira os dados e tente de novo.',
    )
  }

  const hoje = new Date().toISOString().slice(0, 10)
  return (
    <main className="login">
      <h1>Criar conta</h1>
      <p className="pendente">
        Este é um sistema de demonstração e as contas de demonstração são públicas. <strong>Não use dados reais</strong>:
        invente nome, CPF válido e e-mail.
      </p>
      <form onSubmit={enviar}>
        <fieldset className="linha">
          <legend>Eu sou</legend>
          <label className="horario"><input type="radio" name="tipo" checked={!equipe} onChange={() => setEquipe(false)} /> Paciente</label>
          <label className="horario"><input type="radio" name="tipo" checked={equipe} onChange={() => setEquipe(true)} /> Da equipe da clínica</label>
        </fieldset>
        <label>
          Nome completo
          <input name="nome" autoComplete="name" required />
        </label>
        {equipe ? (
          <p className="aviso">Depois de criar a conta, o gestor da clínica define seu papel (recepção, enfermagem, médico).</p>
        ) : (
          <>
            <label>
              CPF
              <input name="cpf" inputMode="numeric" placeholder="000.000.000-00" required />
            </label>
            <label>
              Data de nascimento
              <input name="nascimento" type="date" max={hoje} required />
            </label>
            <label>
              Sexo
              <select name="sexo" required defaultValue="">
                <option value="" disabled>Selecione</option>
                <option value="F">Feminino</option>
                <option value="M">Masculino</option>
                <option value="I">Outro / prefiro não informar</option>
              </select>
            </label>
            <label>
              Telefone (opcional)
              <input name="telefone" type="tel" autoComplete="tel" />
            </label>
          </>
        )}
        <label>
          E-mail
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Senha (mínimo 8 caracteres)
          <input name="senha" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        {erro && <p role="alert" className="erro">{erro}</p>}
        <button type="submit" disabled={enviando}>Criar conta</button>
        <button type="button" className="link" onClick={voltar}>Já tenho conta</button>
      </form>
    </main>
  )
}
