import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { mensagemDeErro } from '../dados'
import { NOME_PAPEL, type Papel } from '../menu'
import { NOME_RISCO, ORDEM, type Risco } from '../triagem'

type Dados = {
  dias: number
  por_dia: { dia: string; atendimentos: number }[]
  consultas_passadas: number
  faltas: number
  espera_media_min: number | null
  riscos: Partial<Record<Risco, number>>
}

const dataBR = (d: string) => new Date(d + 'T00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

// Todos os dias do período, com zero onde não houve atendimento (dia vazio também é dado).
export function preencherDias(porDia: Dados['por_dia'], dias: number, hoje = new Date()) {
  const mapa = new Map(porDia.map((p) => [p.dia, p.atendimentos]))
  return Array.from({ length: dias }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (dias - 1 - i))
    const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { dia, atendimentos: mapa.get(dia) ?? 0 }
  })
}

export function Indicadores() {
  const [dias, setDias] = useState(30)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    setDados(null)
    supabase.rpc('indicadores', { p_dias: dias }).then(({ data, error }) => {
      if (error) return setErro(mensagemDeErro(error, 'Não foi possível carregar os indicadores.'))
      setErro('')
      setDados(data as Dados)
    })
  }, [dias])

  const taxa = dados && dados.consultas_passadas ? Math.round((dados.faltas / dados.consultas_passadas) * 100) : null
  const totalRiscos = dados ? Object.values(dados.riscos).reduce((s, n) => s + (n ?? 0), 0) : 0

  return (
    <>
      <div className="linha topo">
        <h1>Indicadores</h1>
        <label>
          Período
          <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>
            <option value={7}>Últimos 7 dias</option>
            <option value={30}>Últimos 30 dias</option>
            <option value={90}>Últimos 90 dias</option>
          </select>
        </label>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!dados && !erro && <p>Carregando…</p>}
      {dados && (
        <>
          <div className="numeros">
            <div className="cartao">
              <span>Atendimentos</span>
              <strong>{dados.por_dia.reduce((s, p) => s + p.atendimentos, 0)}</strong>
            </div>
            <div className="cartao">
              <span>Taxa de faltas</span>
              <strong>{taxa === null ? '—' : `${taxa}%`}</strong>
              <small>{dados.faltas} de {dados.consultas_passadas} consultas</small>
            </div>
            <div className="cartao">
              <span>Espera média</span>
              <strong>{dados.espera_media_min === null ? '—' : `${dados.espera_media_min} min`}</strong>
              <small>da chegada ao início do atendimento</small>
            </div>
          </div>
          <GraficoDias pontos={preencherDias(dados.por_dia, dados.dias)} />
          <section className="grafico">
            <h2>Classificação de risco nas triagens</h2>
            {totalRiscos === 0 ? (
              <p className="vazio">Nenhuma triagem no período.</p>
            ) : (
              <ul className="barras">
                {ORDEM.map((r) => {
                  const n = dados.riscos[r] ?? 0
                  return (
                    <li key={r}>
                      <span className={`status risco-${r}`}>{NOME_RISCO[r]}</span>
                      <span className="barra"><span style={{ width: `${(n / totalRiscos) * 100}%` }} /></span>
                      <span>{n} ({Math.round((n / totalRiscos) * 100)}%)</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  )
}

// Uma série: barras na cor 1 da paleta validada, sem legenda; rótulo direto só no maior valor.
const COR = '#257de0'
const L = 640
const A = 180
const M = { topo: 18, base: 22, esq: 8, dir: 8 }

function GraficoDias({ pontos }: { pontos: { dia: string; atendimentos: number }[] }) {
  const [ativo, setAtivo] = useState<number | null>(null)
  const max = Math.max(1, ...pontos.map((p) => p.atendimentos))
  const passo = (L - M.esq - M.dir) / pontos.length
  const largura = Math.max(2, passo - 2) // 2px de respiro entre barras
  const y = (v: number) => A - M.base - (v / max) * (A - M.topo - M.base)
  const maior = pontos.map((p) => p.atendimentos).lastIndexOf(max)

  return (
    <figure className="grafico">
      <figcaption><strong>Atendimentos por dia</strong></figcaption>
      <div className="grafico-area">
        <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Atendimentos por dia, máximo de ${max} em ${dataBR(pontos[maior]?.dia ?? '')}. Veja a tabela abaixo.`}>
          <line x1={M.esq} x2={L - M.dir} y1={A - M.base} y2={A - M.base} stroke="#c2c2c2" />
          {pontos.map((p, i) => {
            const x = M.esq + i * passo + (passo - largura) / 2
            const h = A - M.base - y(p.atendimentos)
            return (
              <g key={p.dia}>
                {/* topo arredondado, base reta apoiada no eixo */}
                {h > 0 && (
                  <g fill={COR} opacity={ativo === null || ativo === i ? 1 : 0.55}>
                    <rect x={x} y={y(p.atendimentos)} width={largura} height={h} rx={Math.min(4, largura / 2)} />
                    <rect x={x} y={y(p.atendimentos) + h / 2} width={largura} height={h / 2} />
                  </g>
                )}
                <rect
                  x={M.esq + i * passo} y={M.topo} width={passo} height={A - M.topo - M.base}
                  fill="transparent" tabIndex={0} aria-label={`${dataBR(p.dia)}: ${p.atendimentos}`}
                  onMouseEnter={() => setAtivo(i)} onMouseLeave={() => setAtivo(null)}
                  onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)}
                />
              </g>
            )
          })}
          {pontos[maior].atendimentos > 0 && (
            <text x={M.esq + (maior + 0.5) * passo} y={y(max) - 5} textAnchor="middle" fontSize={11} fontWeight={600} fill="#1c2430">{max}</text>
          )}
          <text x={M.esq} y={A - 5} fontSize={10} fill="#666666">{dataBR(pontos[0].dia)}</text>
          <text x={L - M.dir} y={A - 5} fontSize={10} fill="#666666" textAnchor="end">{dataBR(pontos.at(-1)!.dia)}</text>
        </svg>
        {ativo !== null && (
          <div className="dica" style={{ left: `${((M.esq + (ativo + 0.5) * passo) / L) * 100}%`, top: `${(y(pontos[ativo].atendimentos) / A) * 100}%` }}>
            {dataBR(pontos[ativo].dia)}<br /><strong>{pontos[ativo].atendimentos} atendimento{pontos[ativo].atendimentos === 1 ? '' : 's'}</strong>
          </div>
        )}
      </div>
      <details>
        <summary>Ver tabela</summary>
        <table>
          <thead><tr><th>Dia</th><th>Atendimentos</th></tr></thead>
          <tbody>{pontos.map((p) => <tr key={p.dia}><td>{dataBR(p.dia)}</td><td>{p.atendimentos}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  )
}

type Perfil = { id: string; nome: string; papel: Papel; registro_profissional: string | null; demo: boolean }
type Conta = { id: string; email: string; nome: string | null; criado_em: string }
const PAPEIS_EQUIPE: Papel[] = ['recepcao', 'enfermagem', 'medico', 'gestor']

export function Usuarios() {
  const [eu, setEu] = useState<string | null>(null)
  const [perfis, setPerfis] = useState<Perfil[] | null>(null)
  const [contas, setContas] = useState<Conta[]>([])
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  async function carregar() {
    const { data: s } = await supabase.auth.getSession()
    setEu(s.session?.user.id ?? null)
    const { data, error } = await supabase.from('perfis').select('id, nome, papel, registro_profissional, demo').neq('papel', 'paciente').order('nome')
    if (error) return setErro('Não foi possível carregar os usuários.')
    setPerfis(data as Perfil[])
    const r = await supabase.rpc('contas_sem_papel')
    setContas(r.error ? [] : (r.data as Conta[]))
  }
  useEffect(() => { carregar() }, [])

  const souDemo = perfis?.find((p) => p.id === eu)?.demo ?? false

  async function salvar(id: string, campos: Partial<Perfil>) {
    setErro('')
    setOk('')
    const { data, error } = await supabase.from('perfis').update(campos).eq('id', id).select('id')
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível salvar.'))
    if (!data.length) return setErro('Sem permissão para alterar este usuário.')
    setOk('Alteração salva.')
    carregar()
  }

  async function darPapel(e: React.FormEvent<HTMLFormElement>, conta: Conta) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setErro('')
    setOk('')
    const { error } = await supabase.from('perfis').insert({
      id: conta.id,
      nome: conta.nome || conta.email,
      papel: f.get('papel'),
      registro_profissional: (f.get('registro') as string) || null,
    })
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível liberar o acesso.'))
    setOk(`Acesso liberado para ${conta.nome || conta.email}.`)
    carregar()
  }

  return (
    <>
      <h1>Usuários e papéis</h1>
      {souDemo && (
        <p className="pendente" role="status">
          Você está na conta de demonstração do gestor: pode ver a equipe, mas não alterar papéis nem liberar contas.
          Na clínica de verdade, o gestor faz isso por esta tela.
        </p>
      )}
      {erro && <p role="alert" className="erro">{erro}</p>}
      {ok && <p role="status">{ok}</p>}

      {!souDemo && (
        <section>
          <h2>Contas aguardando papel</h2>
          {contas.length === 0 ? (
            <p className="vazio">Nenhuma conta da equipe aguardando liberação.</p>
          ) : (
            <ul className="pedidos">
              {contas.map((c) => (
                <li key={c.id}>
                  <form className="linha" onSubmit={(e) => darPapel(e, c)}>
                    <span>{c.nome || '(sem nome)'} · {c.email} · criada em {new Date(c.criado_em).toLocaleDateString('pt-BR')}</span>
                    <label>
                      Papel
                      <select name="papel" required defaultValue="">
                        <option value="" disabled>Selecione</option>
                        {PAPEIS_EQUIPE.map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}
                      </select>
                    </label>
                    <label>
                      Registro (CRM/COREN)
                      <input name="registro" />
                    </label>
                    <button type="submit">Liberar acesso</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section>
        <h2>Equipe</h2>
        {!perfis ? <p>Carregando…</p> : (
          <table>
            <thead><tr><th>Nome</th><th>Papel</th><th>Registro</th></tr></thead>
            <tbody>
              {perfis.map((p) => {
                const travado = souDemo || p.demo || p.id === eu
                return (
                  <tr key={p.id}>
                    <td>{p.nome}{p.demo && <span className="aviso"> (demonstração)</span>}{p.id === eu && <span className="aviso"> (você)</span>}</td>
                    <td>
                      {travado ? NOME_PAPEL[p.papel] : (
                        <select aria-label={`Papel de ${p.nome}`} value={p.papel} onChange={(e) => salvar(p.id, { papel: e.target.value as Papel })}>
                          {PAPEIS_EQUIPE.map((x) => <option key={x} value={x}>{NOME_PAPEL[x]}</option>)}
                        </select>
                      )}
                    </td>
                    <td>
                      {travado ? (p.registro_profissional ?? '—') : (
                        <input
                          aria-label={`Registro de ${p.nome}`} defaultValue={p.registro_profissional ?? ''}
                          onBlur={(e) => e.target.value !== (p.registro_profissional ?? '') && salvar(p.id, { registro_profissional: e.target.value || null })}
                        />
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}

type Registro = { quando: string; quem: string | null; papel: Papel | null; paciente: string | null }

export function Auditoria() {
  const [linhas, setLinhas] = useState<Registro[] | null>(null)
  const [filtro, setFiltro] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => {
    supabase.rpc('auditoria_prontuarios').then(({ data, error }) => {
      if (error) return setErro(mensagemDeErro(error, 'Não foi possível carregar a auditoria.'))
      setLinhas(data as Registro[])
    })
  }, [])

  const termo = filtro.trim().toLocaleLowerCase('pt-BR')
  const visiveis = linhas?.filter((l) => !termo || `${l.quem} ${l.paciente}`.toLocaleLowerCase('pt-BR').includes(termo))

  return (
    <>
      <h1>Auditoria de prontuários</h1>
      <p className="aviso">Cada abertura de prontuário fica registrada. Mostrando as 200 mais recentes.</p>
      <label className="grade">
        Filtrar por profissional ou paciente
        <input type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
      </label>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!linhas && !erro && <p>Carregando…</p>}
      {visiveis && (
        <table>
          <thead><tr><th>Quando</th><th>Quem abriu</th><th>Papel</th><th>Prontuário de</th></tr></thead>
          <tbody>
            {visiveis.map((l, i) => (
              <tr key={i}>
                <td>{new Date(l.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td>{l.quem ?? '(conta removida)'}</td>
                <td>{l.papel ? NOME_PAPEL[l.papel] : '—'}</td>
                <td>{l.paciente ?? '—'}</td>
              </tr>
            ))}
            {visiveis.length === 0 && <tr><td colSpan={4} className="vazio">Nenhum registro.</td></tr>}
          </tbody>
        </table>
      )}
    </>
  )
}
