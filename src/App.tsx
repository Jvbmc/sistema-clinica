import { useEffect, useState } from 'react'
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { Login } from './Login'
import { MENU, NOME_PAPEL, type Papel } from './menu'

type Perfil = { nome: string; papel: Papel }

export function App() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined)
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    setPerfil(undefined)
    if (!sessao) return
    supabase
      .from('perfis')
      .select('nome, papel')
      .eq('id', sessao.user.id)
      .maybeSingle()
      .then(({ data }) => setPerfil(data))
  }, [sessao?.user.id])

  if (sessao === undefined) return <p className="carregando">Carregando…</p>
  if (!sessao) return <Login />
  if (perfil === undefined) return <p className="carregando">Carregando…</p>
  if (!perfil)
    return (
      <main className="login">
        <p role="alert">Esta conta ainda não tem um papel. Peça ao gestor para liberar o acesso.</p>
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </main>
    )

  const itens = MENU[perfil.papel]
  return (
    <HashRouter>
      <header>
        <strong>Clínica</strong>
        <nav aria-label="Principal">
          {itens.map((i) => (
            <NavLink key={i.caminho} to={i.caminho}>{i.rotulo}</NavLink>
          ))}
        </nav>
        <span className="usuario">
          {perfil.nome} · {NOME_PAPEL[perfil.papel]}
        </span>
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </header>
      <main>
        <Routes>
          {itens.map((i) => (
            <Route key={i.caminho} path={i.caminho} element={<h1>{i.rotulo}</h1>} />
          ))}
          <Route path="*" element={<Navigate to={itens[0].caminho} replace />} />
        </Routes>
      </main>
    </HashRouter>
  )
}
