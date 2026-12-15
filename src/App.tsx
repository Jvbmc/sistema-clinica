import { useEffect, useState } from 'react'
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { Login } from './Login'
import { MENU, NOME_PAPEL, type Papel } from './menu'
import { Agenda } from './telas/Agenda'
import { Pacientes } from './telas/Pacientes'
import { Agendar } from './telas/Agendar'
import { Triagem } from './telas/Triagem'
import { Fila } from './telas/Fila'
import { MeusAtendimentos, MeusExames, MinhasConsultas } from './telas/Portal'
import { Auditoria, Indicadores, Usuarios } from './telas/Gestor'

const TELAS: Record<string, React.ReactNode> = {
  '/agenda': <Agenda />,
  '/pacientes': <Pacientes />,
  '/agendar': <Agendar />,
  '/triagem': <Triagem />,
  '/fila': <Fila />,
  '/consultas': <MinhasConsultas />,
  '/exames': <MeusExames />,
  '/atendimentos': <MeusAtendimentos />,
  '/indicadores': <Indicadores />,
  '/usuarios': <Usuarios />,
  '/auditoria': <Auditoria />,
}

type Perfil = { nome: string; papel: Papel; aguardandoVinculo?: boolean }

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
      .then(async ({ data }) => {
        if (data?.papel !== 'paciente') return setPerfil(data)
        // Paciente sem ficha visível = CPF já existia e a recepção ainda não confirmou a identidade.
        const { data: ficha } = await supabase.from('pacientes').select('id').maybeSingle()
        setPerfil({ ...data, aguardandoVinculo: !ficha })
      })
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
      {/* HashRouter leria "#conteudo" como rota: o foco vai direto para o main */}
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus() }}>
        Pular para o conteúdo
      </a>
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
      <main id="conteudo" tabIndex={-1}>
        {perfil.aguardandoVinculo && (
          <p className="pendente" role="status">
            Seu CPF já tem ficha nesta clínica. Para proteger seus dados, a recepção confirma sua identidade antes de
            liberar o acesso. Leve um documento com foto na próxima visita.
          </p>
        )}
        <Routes>
          {itens.map((i) => (
            <Route key={i.caminho} path={i.caminho} element={TELAS[i.caminho]} />
          ))}
          <Route path="*" element={<Navigate to={itens[0].caminho} replace />} />
        </Routes>
      </main>
    </HashRouter>
  )
}
