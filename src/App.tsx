import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { MENU } from './menu'
import { PerfilCtx, type Perfil } from './perfil'
import { Aviso, Topo } from './Casca'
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
const LARGAS = ['/fila', '/indicadores']

export function App() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined)
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!sessao) return
    supabase
      .from('perfis')
      .select('nome, papel')
      .eq('id', sessao.user.id)
      .maybeSingle()
      .then(({ data }) => setPerfil(data))
  }, [sessao?.user.id])

  if (!sessao || !perfil) return <p className="carregando">Carregando…</p>

  return (
    <PerfilCtx.Provider value={perfil}>
      <HashRouter>
        {/* HashRouter leria "#conteudo" como rota: o foco vai direto para o main */}
        <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus() }}>
          Pular para o conteúdo
        </a>
        <Topo perfil={perfil} />
        <Conteudo perfil={perfil} />
        <Aviso />
      </HashRouter>
    </PerfilCtx.Provider>
  )
}

function Conteudo({ perfil }: { perfil: Perfil }) {
  const { pathname } = useLocation()
  const itens = MENU[perfil.papel]
  // a chave refaz a entrada da tela a cada troca de rota ou de papel
  return (
    <main id="conteudo" tabIndex={-1} key={`${perfil.papel}${pathname}`} className={`tela${LARGAS.includes(pathname) ? ' largo' : ''}`}>
      <Routes>
        {itens.map((i) => <Route key={i.caminho} path={i.caminho} element={TELAS[i.caminho]} />)}
        <Route path="*" element={<Navigate to={itens[0].caminho} replace />} />
      </Routes>
    </main>
  )
}
